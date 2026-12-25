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

struct LerpU {
    uint n;
    float alpha;
    float w;
    float h;
    uint nBack;
    float dt;
    uint p1_;
    uint p2_;
    float4 views[2];
};

cbuffer u : register(b0) { LerpU u; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer endPos : register(u3);

[numthreads(256, 1, 1)]
void lerpRestore(uint3 gid : SV_DispatchThreadID)
{
    uint i = gid.x;
    uint _e4 = u.nBack;
    if ((i >= _e4)) {
        return;
    }
    float2 e = asfloat(endPos.Load2(i*8));
    if ((e.x >= 0.0)) {
        parts.Store2(0+i*40, asuint(e));
        return;
    } else {
        return;
    }
}
