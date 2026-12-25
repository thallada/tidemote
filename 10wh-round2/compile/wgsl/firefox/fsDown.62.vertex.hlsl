struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

struct VertexOutput_vsFull {
    float2 uv : LOC0;
    float4 pos : SV_Position;
};

VertexOutput_vsFull vsFull(uint vi : SV_VertexID)
{
    VO o = (VO)0;

    float2 uv_1 = float2(float(((vi << 1u) & 2u)), float((vi & 2u)));
    o.pos = float4(((uv_1 * 2.0) - (1.0).xx), 0.0, 1.0);
    o.uv = float2(uv_1.x, (1.0 - uv_1.y));
    VO _e26 = o;
    const VO vo = _e26;
    const VertexOutput_vsFull vo_1 = { vo.uv, vo.pos };
    return vo_1;
}
