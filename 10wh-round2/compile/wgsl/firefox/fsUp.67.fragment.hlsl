struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);

struct FragmentInput_fsUp {
    float2 uv_2 : LOC0;
    float4 pos : SV_Position;
};

float3 scene(float2 uv)
{
    float4 t = src.SampleLevel(samp, uv, 0.0);
    return (t.xyz / (max(1.0, t.w)).xxx);
}

float3 tap(float2 uv_1)
{
    const float3 _e1 = scene(uv_1);
    return _e1;
}

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

float4 fsUp(FragmentInput_fsUp fragmentinput_fsup) : SV_Target0
{
    VO i = { float4(fragmentinput_fsup.pos.xyz, 1.0 / fragmentinput_fsup.pos.w), fragmentinput_fsup.uv_2 };
    float3 c = (float3)0;

    float2 h = ((0.5).xx / float2(NagaDimensions2D(src)));
    const float3 _e14 = tap((i.uv + float2((-2.0 * h.x), 0.0)));
    c = _e14;
    float3 _e16 = c;
    const float3 _e23 = tap((i.uv + float2(-(h.x), h.y)));
    c = (_e16 + (_e23 * 2.0));
    float3 _e27 = c;
    const float3 _e35 = tap((i.uv + float2(0.0, (2.0 * h.y))));
    c = (_e27 + _e35);
    float3 _e37 = c;
    const float3 _e43 = tap((i.uv + float2(h.x, h.y)));
    c = (_e37 + (_e43 * 2.0));
    float3 _e47 = c;
    const float3 _e55 = tap((i.uv + float2((2.0 * h.x), 0.0)));
    c = (_e47 + _e55);
    float3 _e57 = c;
    const float3 _e64 = tap((i.uv + float2(h.x, -(h.y))));
    c = (_e57 + (_e64 * 2.0));
    float3 _e68 = c;
    const float3 _e76 = tap((i.uv + float2(0.0, (-2.0 * h.y))));
    c = (_e68 + _e76);
    float3 _e78 = c;
    const float3 _e86 = tap((i.uv + float2(-(h.x), -(h.y))));
    c = (_e78 + (_e86 * 2.0));
    float3 _e90 = c;
    return float4((_e90 / (12.0).xxx), 0.0);
}
