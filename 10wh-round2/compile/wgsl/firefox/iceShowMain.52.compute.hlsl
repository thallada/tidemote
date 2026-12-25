struct IceShow {
    float k;
    uint cells;
    uint w;
    uint h;
};

RWByteAddressBuffer heat : register(u0);
cbuffer u : register(b1) { IceShow u; }
RWByteAddressBuffer tiles : register(u2);

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

[numthreads(64, 1, 1)]
void iceShowMain(uint3 gid : SV_DispatchThreadID)
{
    float s = (float)0;
    bool local = (bool)0;

    uint c = gid.x;
    uint _e4 = u.cells;
    if ((c >= _e4)) {
        return;
    }
    uint _e10; heat.InterlockedOr((1572864u + c)*4, 0, _e10);
    float ice = asfloat(_e10);
    uint _e16; heat.InterlockedOr((2097156u + c)*4, 0, _e16);
    float _e20 = u.k;
    s = lerp(asfloat(_e16), ice, _e20);
    if ((ice == 0.0)) {
        float _e27 = s;
        local = (_e27 < 0.002);
    } else {
        local = false;
    }
    bool _e31 = local;
    if (_e31) {
        s = 0.0;
    }
    float _e37 = s;
    { uint dummy = 0; heat.InterlockedExchange((2097156u + c)*4, asuint(_e37), dummy); }
    float _e39 = s;
    if ((_e39 > 0.0)) {
        uint _e45; heat.InterlockedOr(10485776, 1u, _e45);
        uint _e48 = u.w;
        uint _e53 = u.w;
        uint _e64 = u.w;
        uint _e68 = u.h;
        uint2 t = min(naga_f2u32((((float2(float(naga_mod(c, _e48)), float(naga_div(c, _e53))) + (0.5).xx) * 32.0) / float2(float(_e64), float(_e68)))), (31u).xx);
        uint _e82; tiles.InterlockedOr(t.y*4, (1u << t.x), _e82);
        return;
    } else {
        return;
    }
}
