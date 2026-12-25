struct SeaU {
    float4 casc[2];
    float4 sys[2];
    float4 wave;
    float4 clock;
    float4 shape;
    uint4 seed;
    uint4 lay[3];
};

cbuffer sea : register(b0) { SeaU sea; }
RWTexture2DArray<float4> seaOut : register(u3);
Texture2DArray<float4> mipIn : register(t4);

uint2 NagaRWDimensions2DArray(RWTexture2DArray<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(ret.x, ret.y, ret.z);
    return ret.xy;
}

[numthreads(8, 8, 1)]
void seaMip(uint3 g : SV_DispatchThreadID)
{
    uint2 size = NagaRWDimensions2DArray(seaOut);
    if (any((g.xy >= size))) {
        return;
    }
    int2 p = int2((g.xy * 2u));
    uint layer = sea.lay[g.z].x;
    int c = int(layer);
    float4 _e19 = mipIn.Load(int4(p, c, int(0)));
    float4 _e26 = mipIn.Load(int4(asint(asuint(p) + asuint(int2(int(1), int(0)))), c, int(0)));
    float4 _e34 = mipIn.Load(int4(asint(asuint(p) + asuint(int2(int(0), int(1)))), c, int(0)));
    float4 _e42 = mipIn.Load(int4(asint(asuint(p) + asuint(int2(int(1), int(1)))), c, int(0)));
    float4 v = (((_e19 + _e26) + _e34) + _e42);
    seaOut[int3(g.xy, layer)] = (v * 0.25);
    return;
}
