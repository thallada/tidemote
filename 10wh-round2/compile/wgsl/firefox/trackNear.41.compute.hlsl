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

struct PickU {
    float2 center_;
    float radius;
    uint selId;
    uint maxOut;
    uint count;
    float2 world;
    uint kindFilter;
    uint p0_;
    uint p1_;
    uint p2_;
};

struct PickEntry {
    Particle particle;
    uint2 partners;
};

cbuffer pu : register(b0) { PickU pu; }
ByteAddressBuffer parts : register(t1);
RWByteAddressBuffer pout : register(u2);
ByteAddressBuffer cellStart : register(t4);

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
void trackNear(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    uint i = (uint)0;

    float2 _e4 = pu.world;
    int2 g = naga_f2i32(_e4);
    float2 _e8 = pu.center_;
    int2 at = naga_mod(asint(asuint(asint(asuint(asint(asuint(naga_f2i32(floor(_e8))) + asuint(int2(int(naga_mod(wg.x, 5u)), int(naga_div(wg.x, 5u)))))) - asuint((int(2)).xx))) + asuint(g)), g);
    uint cell = uint(asint(asuint(asint(asuint(at.y) * asuint(g.x))) + asuint(at.x)));
    uint _e34 = asuint(cellStart.Load(cell*4));
    i = (_e34 + l);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e62 = i;
            i = (_e62 + 256u);
        }
        loop_init = false;
        uint _e37 = i;
        uint _e42 = asuint(cellStart.Load((cell + 1u)*4));
        if ((_e37 < _e42)) {
        } else {
            break;
        }
        {
            uint _e45 = i;
            uint _e48 = asuint(parts.Load(28+_e45*40));
            uint _e51 = pu.selId;
            if ((_e48 == _e51)) {
                uint _e56 = i;
                Particle _e58 = ConstructParticle(asfloat(parts.Load2(_e56*40+0)), asfloat(parts.Load2(_e56*40+8)), asuint(parts.Load(_e56*40+16)), asfloat(parts.Load(_e56*40+20)), asfloat(parts.Load(_e56*40+24)), asuint(parts.Load(_e56*40+28)), asuint(parts.Load(_e56*40+32)), asuint(parts.Load(_e56*40+36)));
                {
                    Particle _value5 = _e58;
                    pout.Store2(16+0, asuint(_value5.pos));
                    pout.Store2(16+8, asuint(_value5.vel));
                    pout.Store(16+16, asuint(_value5.kind));
                    pout.Store(16+20, asuint(_value5.energy));
                    pout.Store(16+24, asuint(_value5.age));
                    pout.Store(16+28, asuint(_value5.id));
                    pout.Store(16+32, asuint(_value5.col));
                    pout.Store(16+36, asuint(_value5.info));
                }
                pout.Store(4, asuint(1u));
            }
        }
    }
    return;
}
