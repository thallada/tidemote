float4 vsGlass(uint vi : SV_VertexID) : SV_Position
{
    float2 uv = float2(float(((vi << 1u) & 2u)), float((vi & 2u)));
    return float4(((uv * 2.0) - (1.0).xx), 0.0, 1.0);
}
