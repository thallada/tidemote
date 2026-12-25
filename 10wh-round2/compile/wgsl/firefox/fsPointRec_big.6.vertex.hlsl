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

struct PointRec {
    float4 quad;
    float4 colPad;
    float4 geom;
    float4 morph;
    float4 squash;
    float4 jelly;
    float4 tile;
    float4 neck;
    float4 fx;
    uint4 bonds0_;
    uint4 bonds1_;
    uint4 contacts0_;
    uint4 contacts1_;
};

struct RecPO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation uint rec : LOC1;
};

static const uint QUAD_HEAD = 56u;
static const uint REC_LIST = 0u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer quadR : register(t16);
ByteAddressBuffer pointRecR : register(t39);

struct VertexOutput_vsPointRec {
    float2 uv : LOC0;
    nointerpolation uint rec : LOC1;
    float4 pos : SV_Position;
};

float4 toClip(float2 px)
{
    float _e5 = view.res.x;
    float _e14 = view.res.y;
    return float4((px.x / (_e5 * 0.5)), (-(px.y) / (_e14 * 0.5)), 0.0, 1.0);
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

VertexOutput_vsPointRec vsPointRec(uint vi : SV_VertexID, uint inst : SV_InstanceID)
{
    RecPO o = (RecPO)0;

    uint n = ((NagaBufferLength(parts) - 0) / 40);
    uint recCap = ((NagaBufferLength(pointRecR) - 0) / 208);
    uint recSlot = asuint(quadR.Load(((((QUAD_HEAD + n) + recCap) + (REC_LIST * recCap)) + inst)*4));
    float4 q = asfloat(pointRecR.Load4(0+recSlot*208));
    float2 corner = ((float2(float((vi & 1u)), float((vi >> 1u))) * 2.0) - (1.0).xx);
    const float4 _e38 = toClip((q.xy + (corner * q.z)));
    o.pos = _e38;
    o.uv = (corner * q.w);
    o.rec = recSlot;
    RecPO _e43 = o;
    const RecPO recpo = _e43;
    const VertexOutput_vsPointRec recpo_1 = { recpo.uv, recpo.rec, recpo.pos };
    return recpo_1;
}
