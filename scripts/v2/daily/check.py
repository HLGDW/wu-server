"""Verify packaging locally. --live only reads public production resources."""
import argparse
import json
from pathlib import Path
import re
import time
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

from edition import PUBLIC, SHARE, BASE, read_json, share_path, verify
from run import ROOT
from sources import UA


def check_package(dist):
    days = verify(ROOT)
    if verify(dist) != days:
        raise ValueError('incomplete packaged archive')
    for directory, names in (
        (PUBLIC, r'(?:\d{4}-\d{2}-\d{2}|latest|index)\.json'),
        (SHARE, r'today-\d{4}-\d{2}-\d{2}\.html'),
    ):
        src = ROOT / directory
        dst = dist / directory
        for path in src.iterdir():
            if not re.fullmatch(names, path.name) or path.is_symlink() or not path.is_file():
                raise ValueError('unexpected daily asset')
            if path.read_bytes() != (dst / path.name).read_bytes():
                raise ValueError('source and deployed file differ')
    print('Daily archive and release package verified:', days)


def public_get(path):
    with urlopen(Request(BASE + '/' + path, headers={'User-Agent': UA}), timeout=12) as response:
        if response.status != 200 or not response.url.startswith(BASE + '/'):
            raise ValueError('unexpected production response')
        return response.read(3 * 1024 * 1024)


def check_live():
    latest = read_json(ROOT / PUBLIC / 'latest.json')
    day = latest['date']
    if b'HLGDW' not in public_get(''):
        raise ValueError('home missing')
    if json.loads(public_get(f'{PUBLIC.as_posix()}/latest.json')) != latest:
        raise ValueError('latest not yet visible')
    if json.loads(public_get(f'{PUBLIC.as_posix()}/{day}.json')) != latest:
        raise ValueError('dated edition missing')
    if json.loads(public_get(f'{PUBLIC.as_posix()}/index.json'))['days'][0]['date'] != day:
        raise ValueError('archive mismatch')
    if ('/#/today/' + day).encode() not in public_get(share_path(day).as_posix()):
        raise ValueError('share page missing')
    if not ET.fromstring(public_get('rss.xml')).findall('./channel/item'):
        raise ValueError('RSS empty')
    print('Verified public home, latest, archive, issue, share and RSS:', day)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    arg = parser.add_mutually_exclusive_group(required=True)
    arg.add_argument('--dist', type=Path)
    arg.add_argument('--live', action='store_true')
    args = parser.parse_args()
    if args.live:
        for delay in (3, 8, 15, 30):
            time.sleep(delay)
            try:
                check_live()
                break
            except (OSError, ValueError, KeyError, IndexError, ET.ParseError):
                if delay == 30:
                    raise
    else:
        check_package(args.dist)
