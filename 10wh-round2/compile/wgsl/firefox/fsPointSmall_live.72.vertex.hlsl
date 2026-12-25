struct View {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float pointGain;
    float lineGain;
    float linkR;
    float time;
    uint selId;
    float matterGain;
    uint focusOn;
    uint roleMask;
    uint stateMode;
    float mute;
    uint memberKind;
    uint memberN;
    uint detail;
    uint culled;
    float splat;
    float tightFrom;
    float level;
    uint flags;
    float interiorFrom;
    float tightSpan;
    float4 tide[4];
    float4 tidePh;
    float4 sun;
    float4 lamp;
    float4 crumble[4];
    float bond;
    uint jellyStamp;
    uint jellyCols;
    uint wraps;
    float4 needle;
    float simT;
    float shownLag;
    float anim;
    float simRec;
};

struct SmallPO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape : LOC2;
};

cbuffer view : register(b0) { View view; }
ByteAddressBuffer smallR : register(t20);

struct VertexOutput_vsPointSmall {
    float2 uv : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape : LOC2;
    float4 pos : SV_Position;
};

float4 toClip(float2 px)
{
    float _e5 = view.res.x;
    float _e14 = view.res.y;
    return float4((px.x / (_e5 * 0.5)), (-(px.y) / (_e14 * 0.5)), 0.0, 1.0);
}

VertexOutput_vsPointSmall vsPointSmall(uint vi : SV_VertexID, uint inst : SV_InstanceID)
{
    SmallPO o = (SmallPO)0;

    uint4 _e6 = asuint(smallR.Load4((2u * inst)*16));
    float4 a = asfloat(_e6);
    uint4 b = asuint(smallR.Load4(((2u * inst) + 1u)*16));
    float2 corner = ((float2(float((vi & 1u)), float((vi >> 1u))) * 2.0) - (1.0).xx);
    const float4 _e33 = toClip((a.xy + (corner * a.z)));
    o.pos = _e33;
    o.uv = (corner * a.w);
    o.col = asfloat(b.xyz);
    o.shape = b.w;
    SmallPO _e42 = o;
    const SmallPO smallpo = _e42;
    const VertexOutput_vsPointSmall smallpo_1 = { smallpo.uv, smallpo.col, smallpo.shape, smallpo.pos };
    return smallpo_1;
}
