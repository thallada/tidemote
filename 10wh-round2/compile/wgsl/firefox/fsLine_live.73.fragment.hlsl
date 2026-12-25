struct LO {
    float4 pos : SV_Position;
    float3 col : LOC0;
};

struct FragmentInput_fsLine {
    float3 col : LOC0;
    float4 pos : SV_Position;
};

float4 fsLine(FragmentInput_fsLine fragmentinput_fsline) : SV_Target0
{
    LO i = { float4(fragmentinput_fsline.pos.xyz, 1.0 / fragmentinput_fsline.pos.w), fragmentinput_fsline.col };
    return float4(i.col, 0.0);
}
