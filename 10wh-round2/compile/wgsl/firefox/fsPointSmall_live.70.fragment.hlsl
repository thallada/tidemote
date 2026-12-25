struct SmallPO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape : LOC2;
};

struct PointOut {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

struct FragmentInput_fsPointSmall {
    float2 uv_1 : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape_1 : LOC2;
    float4 pos : SV_Position;
};

float spriteFalloff(float2 uv, uint shape)
{
    float d2_ = dot(uv, uv);
    if ((d2_ >= 1.0)) {
        return 0.0;
    }
    if ((shape < 12u)) {
        float t = max(0.0, (1.0 - (d2_ / 0.7225)));
        return ((t * t) / 0.7225);
    }
    switch(shape) {
        case 12u: {
            float t_1 = ((sqrt(d2_) - 0.62) / 0.2);
            return exp((-(t_1) * t_1));
        }
        case 13u: {
            float2 a = abs(uv);
            float t_2 = max(0.0, ((1.0 - ((a.x * a.y) * 40.0)) - (d2_ * 0.7)));
            return ((t_2 * t_2) * (1.0 - d2_));
        }
        default: {
            float t_3 = (1.0 - d2_);
            return (t_3 * t_3);
        }
    }
}

PointOut ConstructPointOut(float4 arg0, float4 arg1) {
    PointOut ret = (PointOut)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

PointOut fsPointSmall(FragmentInput_fsPointSmall fragmentinput_fspointsmall)
{
    SmallPO i = { float4(fragmentinput_fspointsmall.pos.xyz, 1.0 / fragmentinput_fspointsmall.pos.w), fragmentinput_fspointsmall.uv_1, fragmentinput_fspointsmall.col, fragmentinput_fspointsmall.shape_1 };
    const float _e5 = spriteFalloff(i.uv, (i.shape & 255u));
    float4 c = float4((i.col * _e5), (_e5 * 0.7));
    const PointOut pointout = ConstructPointOut(c, (c * float(((i.shape & 256u) != 0u))));
    return pointout;
}
