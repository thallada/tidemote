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
RWByteAddressBuffer pout : register(u2);
RWByteAddressBuffer fallback : register(u5);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

typedef uint ret_Constructarray3_uint_[3];
ret_Constructarray3_uint_ Constructarray3_uint_(uint arg0, uint arg1, uint arg2) {
    uint ret[3] = { arg0, arg1, arg2 };
    return ret;
}

[numthreads(1, 1, 1)]
void trackArgs()
{
    uint _e3 = pu.count;
    uint _e11 = asuint(pout.Load(4));
    {
        uint _value2[3] = Constructarray3_uint_(((_e11 == 1u) ? 0u : naga_div((_e3 + 255u), 256u)), 1u, 1u);
        fallback.Store(0, asuint(_value2[0]));
        fallback.Store(4, asuint(_value2[1]));
        fallback.Store(8, asuint(_value2[2]));
    }
    return;
}
