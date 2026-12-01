"""Reads files out of the game's VPK archives (version 1 and 2), like GCFScape.

  index = {}
  index_vpk(r"...\\tf\\tf2_misc_dir.vpk", index)
  data = vpk_bytes(index, "scripts/items/items_game.txt")

Paths are matched in lower case with forward slashes.
"""

import struct

VPK_SIGNATURE = 0x55AA1234
# Archive index of files stored in the _dir.vpk itself, after the tree.
IN_DIR_ARCHIVE = 0x7FFF


def read_cstr(handle):
    out = bytearray()
    while True:
        c = handle.read(1)
        if c in (b"\0", b""):
            return out.decode("utf-8", "replace")
        out += c


def index_vpk(dir_path, index):
    """Adds every file of one _dir.vpk to `index` (path -> where its bytes are)."""
    base = dir_path[: -len("_dir.vpk")]
    with open(dir_path, "rb") as handle:
        signature, version, tree = struct.unpack("<III", handle.read(12))
        if signature != VPK_SIGNATURE:
            raise ValueError(f"not a vpk: {dir_path}")
        if version == 2:
            handle.read(16)
        data_start = handle.tell() + tree
        while True:
            ext = read_cstr(handle)
            if not ext:
                break
            while True:
                path = read_cstr(handle)
                if not path:
                    break
                while True:
                    name = read_cstr(handle)
                    if not name:
                        break
                    _crc, pre, arch, off, length, _term = struct.unpack("<IHHIIH", handle.read(18))
                    preload = handle.read(pre)
                    folder = path.strip()
                    full = (folder + "/" if folder else "") + name + "." + ext
                    index[full.lower()] = (dir_path, base, arch, off, length, preload, data_start)


def vpk_bytes(index, path):
    """The bytes of one file in the indexed archives, or None when it is not there."""
    entry = index.get(path.lower())
    if entry is None:
        return None
    dir_path, base, arch, off, length, preload, data_start = entry
    if length == 0:
        return preload
    if arch == IN_DIR_ARCHIVE:
        with open(dir_path, "rb") as handle:
            handle.seek(data_start + off)
            return preload + handle.read(length)
    with open(f"{base}_{arch:03d}.vpk", "rb") as handle:
        handle.seek(off)
        return preload + handle.read(length)
