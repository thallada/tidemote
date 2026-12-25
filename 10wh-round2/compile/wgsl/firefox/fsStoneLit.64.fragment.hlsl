struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

struct LitOut {
    float4 scene : SV_Target0;
    float4 pile : SV_Target1;
};

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);
Texture2D<float4> liveTex : register(t12);
Texture2D<float4> stoneCacheTex : register(t16);
cbuffer stoneXf : register(b17) { float4 stoneXf; }

struct FragmentInput_fsStoneLit {
    float2 uv : LOC0;
    float4 pos : SV_Position;
};

float4 underCells(float4 t, float3 st, float cells)
{
    return float4((t.xyz + ((st * (1.0 - min(1.0, t.w))) * max(1.0, t.w))), t.w);
}

float4 overCells(float4 t_1, float4 l, float3 st_1, float cells_1)
{
    const float4 _e4 = underCells(t_1, st_1, cells_1);
    if ((l.w <= 0.0)) {
        return _e4;
    }
    float a = max(1.0, t_1.w);
    return float4((lerp((_e4.xyz / (a).xxx), (l.xyz / (max(1.0, l.w)).xxx), min(1.0, l.w)) * a), t_1.w);
}

float lookL(float3 c)
{
    return dot(c, float3(0.2126, 0.7152, 0.0722));
}

float cellShare(float4 all_, float4 live)
{
    const float _e8 = lookL((live.xyz / (max(1.0, live.w)).xxx));
    const float _e15 = lookL((all_.xyz / (max(1.0, all_.w)).xxx));
    return clamp((_e8 / max(_e15, 0.0001)), 0.0, 1.0);
}

LitOut ConstructLitOut(float4 arg0, float4 arg1) {
    LitOut ret = (LitOut)0;
    ret.scene = arg0;
    ret.pile = arg1;
    return ret;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

LitOut fsStoneLit(FragmentInput_fsStoneLit fragmentinput_fsstonelit)
{
    VO i = { float4(fragmentinput_fsstonelit.pos.xyz, 1.0 / fragmentinput_fsstonelit.pos.w), fragmentinput_fsstonelit.uv };
    bool local = (bool)0;

    float4 _e3 = stoneXf;
    float4 _e7 = stoneXf;
    float2 cuv = ((i.uv * _e3.xy) + _e7.zw);
    float2 cs = float2(NagaDimensions2D(stoneCacheTex));
    float4 _e23 = stoneCacheTex.Load(int3(naga_f2i32(clamp((cuv * cs), (0.0).xx, (cs - (1.0).xx))), int(0)));
    float pile = _e23.w;
    float4 t_2 = src.Load(int3(naga_f2i32(i.pos.xy), int(0)));
    float4 l_1 = liveTex.Load(int3(naga_f2i32(i.pos.xy), int(0)));
    const float _e37 = cellShare(t_2, l_1);
    if ((l_1.w <= 0.0)) {
        local = (max(l_1.x, max(l_1.y, l_1.z)) > 0.0001);
    } else {
        local = false;
    }
    bool _e51 = local;
    float lit_ = float(_e51);
    float4 _e56 = stoneCacheTex.SampleLevel(samp, cuv, 0.0);
    const float4 _e58 = overCells(t_2, l_1, _e56.xyz, _e37);
    const LitOut litout = ConstructLitOut(_e58, float4(max(min(1.0, t_2.w), lit_), 0.0, 0.0, pile));
    return litout;
}
