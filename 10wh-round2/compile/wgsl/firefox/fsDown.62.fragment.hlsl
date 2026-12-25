struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);

struct FragmentInput_fsDown {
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

float4 fsDown(FragmentInput_fsDown fragmentinput_fsdown) : SV_Target0
{
    VO i = { float4(fragmentinput_fsdown.pos.xyz, 1.0 / fragmentinput_fsdown.pos.w), fragmentinput_fsdown.uv_2 };
    float3 c = (float3)0;

    float2 h = ((1.0).xx / float2(NagaDimensions2D(src)));
    const float3 _e8 = tap(i.uv);
    c = (_e8 * 4.0);
    float3 _e12 = c;
    const float3 _e15 = tap((i.uv - h));
    c = (_e12 + _e15);
    float3 _e17 = c;
    const float3 _e20 = tap((i.uv + h));
    c = (_e17 + _e20);
    float3 _e22 = c;
    const float3 _e29 = tap((i.uv + float2(h.x, -(h.y))));
    c = (_e22 + _e29);
    float3 _e31 = c;
    const float3 _e38 = tap((i.uv - float2(h.x, -(h.y))));
    c = (_e31 + _e38);
    float3 _e40 = c;
    return float4((_e40 / (8.0).xxx), 0.0);
}
