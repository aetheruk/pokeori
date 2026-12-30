# Run models
Rattata (19), Geodude (74), and Pidgey (16) models are from
https://github.com/Pokemon-3D-api/assets/tree/main/models/opt/regular
(original model/texture rights retained by their respective owners). The GLBs
are decoded offline to remove KHR_draco_mesh_compression while retaining the
skinned meshes, original texture, and all joints. No network or runtime decoder
is required; locomotion uses the renderer's procedural skeleton poses.

Pidgey uses the single shared cacheable model from /games/fly/models/pidgey.glb.

Model textures are losslessly extracted into adjacent same-origin WebP files to avoid blob network requests under the production Content Security Policy.
