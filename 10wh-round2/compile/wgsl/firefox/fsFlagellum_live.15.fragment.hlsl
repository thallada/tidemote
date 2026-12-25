struct FlagVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    float shade : LOC2;
};

struct FlagPO {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

struct FragmentInput_fsFlagellum {
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    float shade : LOC2;
    float4 pos : SV_Position;
};

FlagPO ConstructFlagPO(float4 arg0, float4 arg1) {
    FlagPO ret = (FlagPO)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

FlagPO fsFlagellum(FragmentInput_fsFlagellum fragmentinput_fsflagellum)
{
    FlagVO i = { float4(fragmentinput_fsflagellum.pos.xyz, 1.0 / fragmentinput_fsflagellum.pos.w), fragmentinput_fsflagellum.uv, fragmentinput_fsflagellum.col, fragmentinput_fsflagellum.shade };
    float core = exp(((-(i.uv.y) * i.uv.y) * 4.0));
    float env = (smoothstep(0.0, 0.08, i.uv.x) * (1.0 - smoothstep(0.84, 1.0, i.uv.x)));
    float a = (((core * env) * i.shade) * 0.62);
    float3 rgb = (i.col * a);
    float4 out_ = float4(rgb, 0.0);
    const FlagPO flagpo = ConstructFlagPO(out_, out_);
    return flagpo;
}
