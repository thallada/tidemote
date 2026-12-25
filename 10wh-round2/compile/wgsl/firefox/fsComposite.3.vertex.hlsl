struct CompVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

struct VertexOutput_vsComp {
    float2 uv : LOC0;
    float4 pos : SV_Position;
};

VertexOutput_vsComp vsComp(uint vi : SV_VertexID)
{
    CompVO o = (CompVO)0;

    float2 uv_1 = float2(float(((vi << 1u) & 2u)), float((vi & 2u)));
    o.pos = float4(((uv_1 * 2.0) - (1.0).xx), 0.0, 1.0);
    o.uv = float2(uv_1.x, (1.0 - uv_1.y));
    CompVO _e26 = o;
    const CompVO compvo = _e26;
    const VertexOutput_vsComp compvo_1 = { compvo.uv, compvo.pos };
    return compvo_1;
}
