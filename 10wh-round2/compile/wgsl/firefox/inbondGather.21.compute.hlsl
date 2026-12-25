struct Particle {
    float2 pos;
    float2 vel;
    uint kind;
    float energy;
    float age;
    uint id;
    uint col;
    uint info;
};

struct Views {
    int4 first[2];
    uint4 count[2];
    uint4 grid;
};

static const uint FIRST_LIFE = 5u;
static const uint NONE = 4294967295u;
static const uint LIVE_AT = 524289u;

ByteAddressBuffer intent : register(t1);
ByteAddressBuffer parts : register(t2);
RWByteAddressBuffer bondsIn : register(u3);
cbuffer views : register(b4) { Views views; }
ByteAddressBuffer cellStart : register(t5);

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 liveRange(uint3 wg_1)
{
    uint v = wg_1.z;
    uint4 _e6 = views.count[v];
    if (any((wg_1.xy >= _e6.xy))) {
        return (0u).xx;
    }
    uint4 _e14 = views.grid;
    int2 g = int2(_e14.xy);
    int4 _e20 = views.first[v];
    int2 at = asint(asuint(_e20.xy) + asuint(int2(wg_1.xy)));
    if ((v == 1u)) {
        int4 _e30 = views.first[0];
        int4 _e36 = views.first[0];
        int2 o = asint(asuint(asint(asuint(at) - asuint(_e30.xy))) - asuint(asint(asuint(g) * asuint(naga_f2i32(floor((float2(asint(asuint(at) - asuint(_e36.xy))) / float2(g))))))));
        uint4 _e50 = views.count[0];
        if (all((uint2(o) < _e50.xy))) {
            return (0u).xx;
        }
    }
    int2 c = naga_mod(asint(asuint(naga_mod(at, g)) + asuint(g)), g);
    uint _e64 = views.grid.x;
    uint cell = ((uint(c.y) * _e64) + uint(c.x));
    uint s0_ = asuint(cellStart.Load(cell*4));
    uint _e76 = asuint(cellStart.Load((LIVE_AT + cell)*4));
    uint _e82 = asuint(cellStart.Load((cell + 1u)*4));
    return uint2(s0_, min((s0_ + _e76), _e82));
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

[numthreads(64, 1, 1)]
void inbondGather(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    uint i = (uint)0;
    uint b = (uint)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;

    const uint2 _e2 = liveRange(wg);
    if ((_e2.x >= _e2.y)) {
        return;
    }
    i = (_e2.x + l);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e80 = i;
            i = (_e80 + 64u);
        }
        loop_init = false;
        uint _e9 = i;
        if ((_e9 < _e2.y)) {
        } else {
            break;
        }
        {
            uint _e13 = i;
            uint k = asuint(parts.Load(16+_e13*40));
            if ((k < FIRST_LIFE)) {
                continue;
            }
            uint _e20 = i;
            uint4 it = asuint(intent.Load4(_e20*16));
            b = 0u;
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    uint _e78 = b;
                    b = (_e78 + 1u);
                }
                loop_init_1 = false;
                uint _e25 = b;
                if ((_e25 < 2u)) {
                } else {
                    break;
                }
                {
                    uint _e30 = b;
                    uint j = ((_e30 == 1u) ? it.w : it.z);
                    if (!((j == NONE))) {
                        uint _e39 = i;
                        local = (j == _e39);
                    } else {
                        local = true;
                    }
                    bool _e42 = local;
                    if (!(_e42)) {
                        local_1 = (j >= ((NagaBufferLength(parts) - 0) / 40));
                    } else {
                        local_1 = true;
                    }
                    bool _e50 = local_1;
                    if (!(_e50)) {
                        uint _e57 = asuint(parts.Load(16+j*40));
                        local_2 = (_e57 != k);
                    } else {
                        local_2 = true;
                    }
                    bool _e60 = local_2;
                    if (_e60) {
                        continue;
                    }
                    uint _e66; bondsIn.InterlockedAdd((j * 5u)*4, 1u, _e66);
                    if ((_e66 < 4u)) {
                        uint _e76 = i;
                        { uint dummy = 0; bondsIn.InterlockedExchange((((j * 5u) + 1u) + _e66)*4, _e76, dummy); }
                    }
                }
            }
        }
    }
    return;
}
