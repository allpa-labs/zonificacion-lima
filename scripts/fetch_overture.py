#!/usr/bin/env python3
"""Download the footprints, streets and green areas that build_city_tiles.py needs -> data/raw/overture/ov_*.parquet

Reads only the row groups that touch the box, straight from Overture's public bucket. Widen BOX to cover more of Lima.
"""
import concurrent.futures as cf
import io
import re
from pathlib import Path

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq
import requests

BUCKET = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
OUT = Path(__file__).resolve().parents[1] / 'data/raw/overture'
BOX = (-77.078, -12.118, -77.012, -12.062)   # west, south, east, north
LAYERS = [('buildings', 'building', ['id', 'height', 'num_floors', 'sources', 'class', 'bbox', 'geometry']),
          ('transportation', 'segment', ['id', 'subtype', 'class', 'names', 'access_restrictions', 'bbox', 'geometry']),
          ('base', 'land_use', ['id', 'class', 'subtype', 'names', 'bbox', 'geometry']),
          ('base', 'land', ['id', 'class', 'subtype', 'bbox', 'geometry'])]
http = requests.Session()
http.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=32, max_retries=4))


class Remote(io.RawIOBase):
    """A file in the bucket, read by byte ranges."""

    def __init__(self, key, size):
        self.key, self.size, self.at = key, size, 0

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def read(self, n=-1):
        n = self.size - self.at if n < 0 else n
        if n == 0:
            return b''
        r = http.get(BUCKET + self.key, headers={'Range': f'bytes={self.at}-{self.at + n - 1}'}, timeout=60)
        r.raise_for_status()
        self.at += len(r.content)
        return r.content


def listing(prefix, folders=False):
    out, token = [], None
    while True:
        params = {'list-type': 2, 'prefix': prefix, **({'delimiter': '/'} if folders else {}), **({'continuation-token': token} if token else {})}
        r = http.get(BUCKET, params=params, timeout=60)
        r.raise_for_status()
        out += re.findall(r'<Prefix>(release/[^<]+/)</Prefix>', r.text) if folders else [(k, int(n)) for k, n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', r.text)]
        more = re.search(r'<NextContinuationToken>([^<]+)', r.text)
        if not more:
            return out
        token = more[1]


def groups(file):
    """Row groups whose box overlaps ours, from the statistics in the footer."""
    meta = pq.ParquetFile(pa.PythonFile(Remote(*file)), pre_buffer=False).metadata
    col = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
    w, s, e, n = BOX
    for g in range(meta.num_row_groups):
        st = lambda c: meta.row_group(g).column(col[f'bbox.{c}']).statistics
        if st('xmin').min < e and st('xmax').max > w and st('ymin').min < n and st('ymax').max > s:
            yield file, g


def rows(hit, columns):
    file, g = hit
    t = pq.ParquetFile(pa.PythonFile(Remote(*file))).read_row_group(g, columns=columns)
    b = t['bbox'].combine_chunks()
    f = lambda c: pc.struct_field(b, c)
    w, s, e, n = BOX
    return t.filter(pc.and_(pc.and_(pc.less(f('xmin'), e), pc.greater(f('xmax'), w)), pc.and_(pc.less(f('ymin'), n), pc.greater(f('ymax'), s))))


def main():
    release = sorted(listing('release/', folders=True))[-1]
    print(release)
    OUT.mkdir(parents=True, exist_ok=True)
    for theme, kind, columns in LAYERS:
        files = [f for f in listing(f'{release}theme={theme}/type={kind}/') if f[0].endswith('.parquet')]
        with cf.ThreadPoolExecutor(24) as pool:
            hits = [h for found in pool.map(lambda f: list(groups(f)), files) for h in found]
        with cf.ThreadPoolExecutor(6) as pool:
            table = pa.concat_tables(list(pool.map(lambda h: rows(h, columns), hits)))
        pq.write_table(table, OUT / f'ov_{kind}.parquet')
        print(kind, table.num_rows)


if __name__ == '__main__':
    main()
