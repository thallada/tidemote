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
ByteAddressBuffer cellStart : register(t3);

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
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
void watchNear(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    uint i = (uint)0;
    bool local = (bool)0;

    uint k = wg.y;
    uint2 _e5 = wu.grid;
    int2 g = int2(_e5);
    float4 _e10 = wu.near[k];
    int2 at = naga_mod(asint(asuint(asint(asuint(asint(asuint(naga_f2i32(floor(_e10.xy))) + asuint(int2(int(naga_mod(wg.x, 5u)), int(naga_div(wg.x, 5u)))))) - asuint((int(2)).xx))) + asuint(g)), g);
    uint cell = uint(asint(asuint(asint(asuint(at.y) * asuint(g.x))) + asuint(at.x)));
    uint id = wu.ids[naga_div(k, 4u)][naga_mod(k, 4u)];
    uint _e46 = asuint(cellStart.Load(cell*4));
    i = (_e46 + l);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e79 = i;
            i = (_e79 + 256u);
        }
        loop_init = false;
        uint _e49 = i;
        uint _e54 = asuint(cellStart.Load((cell + 1u)*4));
        if ((_e49 < _e54)) {
        } else {
            break;
        }
        {
            uint _e57 = i;
            Particle p = ConstructParticle(asfloat(parts.Load2(_e57*40+0)), asfloat(parts.Load2(_e57*40+8)), asuint(parts.Load(_e57*40+16)), asfloat(parts.Load(_e57*40+20)), asfloat(parts.Load(_e57*40+24)), asuint(parts.Load(_e57*40+28)), asuint(parts.Load(_e57*40+32)), asuint(parts.Load(_e57*40+36)));
            if ((p.id == id)) {
                local = (p.kind >= FIRST_LIFE);
            } else {
                local = false;
            }
            bool _e68 = local;
            if (_e68) {
                wout.Store4(k*16+0, asuint(float4(p.pos, p.vel)));
                wout.Store(k*4+512, asuint(1u));
            }
        }
    }
    return;
}
