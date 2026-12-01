"""Valve KeyValues text (items_game.txt, tf_english.txt) as nested dicts.

  parse_vdf(text) -> {"items_game": {"items": {"5021": {...}}}}

Keys keep their case. A key that appears twice in one block (items_game repeats
some sections) has its blocks merged, later values winning; for plain values
the later one wins too. Comments (//), unquoted tokens, escaped quotes and the
platform conditions Valve writes after a value ([$WIN32]) are understood; the
conditions are ignored.
"""

import codecs

ESCAPES = {"n": "\n", "t": "\t", "\\": "\\", '"': '"'}


def decode_text(data):
    """Text of a game file: UTF-16 with a byte order mark (tf_english.txt) or UTF-8."""
    if data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return data.decode("utf-16")
    return data.decode("utf-8-sig", "replace")


def _tokens(text):
    i, size = 0, len(text)
    while i < size:
        c = text[i]
        if c.isspace():
            i += 1
        elif text.startswith("//", i):
            end = text.find("\n", i)
            i = size if end < 0 else end
        elif c in "{}":
            yield c
            i += 1
        elif c == "[":
            # A platform condition such as [$WIN32]; it applies to the token before it.
            end = text.find("]", i)
            i = size if end < 0 else end + 1
        elif c == '"':
            out, i = [], i + 1
            while i < size and text[i] != '"':
                if text[i] == "\\" and i + 1 < size:
                    out.append(ESCAPES.get(text[i + 1], text[i + 1]))
                    i += 2
                else:
                    out.append(text[i])
                    i += 1
            yield ("s", "".join(out))
            i += 1
        else:
            start = i
            while i < size and not text[i].isspace() and text[i] not in '{}"':
                i += 1
            yield ("s", text[start:i])


def _merge(block, key, value):
    known = block.get(key)
    if isinstance(known, dict) and isinstance(value, dict):
        for sub_key, sub_value in value.items():
            _merge(known, sub_key, sub_value)
    else:
        block[key] = value


def parse_vdf(text):
    root, stack, key = {}, [], None
    block = root
    for token in _tokens(text):
        if token == "{":
            if key is None:
                raise ValueError("a block without a key")
            child = {}
            stack.append((block, key))
            block, key = child, None
        elif token == "}":
            if not stack:
                raise ValueError("a closing brace without a block")
            child = block
            block, parent_key = stack.pop()
            _merge(block, parent_key, child)
        elif key is None:
            key = token[1]
        else:
            _merge(block, key, token[1])
            key = None
    if stack:
        raise ValueError("the text ends inside a block")
    return root
