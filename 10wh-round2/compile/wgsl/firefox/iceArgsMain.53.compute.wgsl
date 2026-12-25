struct IceShow { k: f32, cells: u32, w: u32, h: u32 }
@group(0) @binding(0) var<storage, read_write> heat: array<atomic<u32>>;
@group(0) @binding(1) var<uniform> u: IceShow;
@group(0) @binding(3) var<storage, read_write> args: array<u32>;
@compute @workgroup_size(1) fn iceArgsMain() { let any = atomicLoad(&heat[2097152u]) | atomicLoad(&heat[2621444u]); atomicStore(&heat[2621444u], 0u); args[0] = select(0u, (u.cells + 63u) / 64u, any != 0u); args[1] = 1u; args[2] = 1u; }