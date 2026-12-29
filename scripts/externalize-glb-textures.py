"""Move embedded GLB images to same-origin files without changing geometry."""
import json
import struct
import sys
from pathlib import Path

for path in map(Path, sys.argv[1:]):
    data = path.read_bytes()
    magic, version, length, json_len, json_type = struct.unpack_from('<5I', data)
    assert (magic, version, length, json_type) == (0x46546c67, 2, len(data), 0x4e4f534a)
    model = json.loads(data[20:20 + json_len])
    bin_len, bin_type = struct.unpack_from('<2I', data, 20 + json_len)
    binary = data[28 + json_len:]
    assert bin_type == 0x004e4942 and len(binary) == bin_len
    assert len(model['buffers']) == 1
    views = model['bufferViews']
    removed = set()
    for i, image in enumerate(model.get('images', [])):
        if 'bufferView' not in image:
            continue
        index = image.pop('bufferView')
        view = views[index]
        assert view.get('buffer', 0) == 0
        offset = view.get('byteOffset', 0)
        extension = {'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg'}[image.pop('mimeType')]
        image['uri'] = f'{path.stem}-texture-{i}.{extension}'
        path.with_name(image['uri']).write_bytes(binary[offset:offset + view['byteLength']])
        removed.add(index)
    if not removed:
        continue
    mapping, new_views, new_bin = {}, [], bytearray()
    for index, view in enumerate(views):
        if index in removed:
            continue
        offset = view.get('byteOffset', 0)
        assert view.get('buffer', 0) == 0
        new_bin.extend(bytes(-len(new_bin) % 4))
        mapping[index] = len(new_views)
        new_views.append({**view, 'byteOffset': len(new_bin)})
        new_bin.extend(binary[offset:offset + view['byteLength']])
    def remap(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key == 'bufferView':
                    value[key] = mapping[child]
                else:
                    remap(child)
        elif isinstance(value, list):
            for item in value:
                remap(item)
    model['bufferViews'] = new_views
    remap(model)
    model['buffers'][0]['byteLength'] = len(new_bin)
    new_bin.extend(bytes(-len(new_bin) % 4))
    json_bytes = json.dumps(model, separators=(',', ':'), ensure_ascii=False).encode()
    json_bytes += b' ' * (-len(json_bytes) % 4)
    result = struct.pack('<5I', magic, 2, 28 + len(json_bytes) + len(new_bin), len(json_bytes), json_type)
    result += json_bytes + struct.pack('<2I', len(new_bin), bin_type) + new_bin
    path.write_bytes(result)
    print(path, len(data), '->', len(result), f'({len(removed)} local textures)')
