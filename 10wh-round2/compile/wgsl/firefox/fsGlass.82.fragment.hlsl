Texture2D<float4> src : register(t0);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[1]];
cbuffer gu : register(b2) { float4 gu; }

struct FragmentInput_fsGlass {
    float4 pos_1 : SV_Position;
};

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

float4 fsGlass(FragmentInput_fsGlass fragmentinput_fsglass) : SV_Target0
{
    float4 pos = float4(fragmentinput_fsglass.pos_1.xyz, 1.0 / fragmentinput_fsglass.pos_1.w);
    float3 c = (float3)0;
    float w = 1.0;
    float t = 1.0;

    float2 size = float2(NagaDimensions2D(src));
    float _e6 = gu.z;
    float sigma = max(_e6, 0.5);
    float k = (-0.5 / (sigma * sigma));
    float4 _e17 = src.SampleLevel(samp, (pos.xy / size), 0.0);
    c = _e17.xyz;
    float reach = ceil((3.0 * sigma));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            float _e76 = t;
            t = (_e76 + 2.0);
        }
        loop_init = false;
        float _e27 = t;
        if ((_e27 <= reach)) {
        } else {
            break;
        }
        {
            float _e29 = t;
            float _e30 = t;
            float w1_ = exp(((_e29 * _e30) * k));
            float _e34 = t;
            float _e37 = t;
            float w2_ = exp((((_e34 + 1.0) * (_e37 + 1.0)) * k));
            float4 _e44 = gu;
            float _e46 = t;
            float2 o = ((_e44.xy * (_e46 + (w2_ / (w1_ + w2_)))) / size);
            float2 at = (pos.xy / size);
            float3 _e54 = c;
            float4 _e59 = src.SampleLevel(samp, (at + o), 0.0);
            float4 _e65 = src.SampleLevel(samp, (at - o), 0.0);
            c = (_e54 + ((_e59.xyz + _e65.xyz) * (w1_ + w2_)));
            float _e71 = w;
            w = (_e71 + (2.0 * (w1_ + w2_)));
        }
    }
    float3 _e79 = c;
    float _e80 = w;
    return float4(min((_e79 / (_e80).xxx), (1.0).xxx), 1.0);
}
