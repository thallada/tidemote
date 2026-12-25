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

struct WatchU {
    uint count;
    uint n;
    uint2 grid;
    uint4 ids[8];
    float4 near[32];
};

struct WatchOut {
    float4 at[32];
    uint found[32];
};

static const uint FIRST_LIFE = 5u;

cbuffer wu : register(b0) { WatchU wu; }
ByteAddressBuffer parts : register(t1);
RWByteAddressBuffer wout : register(u2);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

Particle ConstructParticle(float2 arg0, float2 arg1, uint arg2, float arg3, float arg4, uint arg5, uint arg6, uint arg7) {
    Particle ret = (Particle)0;
    ret.pos = arg0;
    ret.vel = arg1;
    ret.kind = arg2;
    ret.energy = arg3;
    ret.age = arg4;
    ret.id = arg5;
    ret.col = arg6;
    ret.info = arg7;
    return ret;
}

[numthreads(256, 1, 1)]
void watchMain(uint3 gid : SV_DispatchThreadID)
{
    uint k = 0u;

    uint i = gid.x;
    uint _e4 = wu.count;
    if ((i >= _e4)) {
        return;
    }
    Particle p = ConstructParticle(asfloat(parts.Load2(i*40+0)), asfloat(parts.Load2(i*40+8)), asuint(parts.Load(i*40+16)), asfloat(parts.Load(i*40+20)), asfloat(parts.Load(i*40+24)), asuint(parts.Load(i*40+28)), asuint(parts.Load(i*40+32)), asuint(parts.Load(i*40+36)));
    if ((p.kind < FIRST_LIFE)) {
        return;
    }
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e45 = k;
            k = (_e45 + 1u);
        }
        loop_init = false;
        uint _e14 = k;
        uint _e17 = wu.n;
        if ((_e14 < _e17)) {
        } else {
            break;
        }
        {
            uint _e21 = k;
            uint _e25 = k;
            uint _e29 = wu.ids[naga_div(_e21, 4u)][naga_mod(_e25, 4u)];
            if ((_e29 == p.id)) {
                uint _e34 = k;
                wout.Store4(_e34*16+0, asuint(float4(p.pos, p.vel)));
                uint _e41 = k;
                wout.Store(_e41*4+512, asuint(1u));
            }
        }
    }
    return;
}
