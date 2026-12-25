struct MicroView {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float4 p[4];
    float level;
    uint lit_;
    int _end_pad_0;
    int _end_pad_1;
};

struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
cbuffer microView : register(b6) { MicroView microView; }
Texture2D<float4> stoneTex : register(t7);
Texture2D<float4> stoneTop : register(t8);

struct FragmentInput_fsStoneCache {
    float2 uv_2 : LOC0;
    float4 pos : SV_Position;
};

float hash12_(float2 p)
{
    float3 p3_ = (float3)0;

    p3_ = frac((float3(p.xyx) * 0.1031));
    float3 _e7 = p3_;
    float3 _e8 = p3_;
    float3 _e9 = p3_;
    p3_ = (_e7 + (dot(_e8, (_e9.yzx + (33.33).xxx))).xxx);
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return frac(((_e18 + _e20) * _e23));
}

float stoneNoiseGrad(float2 c, float2 f)
{
    const float _e2 = hash12_(c);
    return (dot(((float2(_e2, frac((_e2 * 37.17))) * 2.0) - (1.0).xx), f) * 1.3);
}

float stoneNoise(float2 p_1)
{
    float2 q = mul(p_1, float2x2(float2(0.8, 0.6), float2(-0.6, 0.8)));
    float2 c_2 = floor(q);
    float2 f_1 = frac(q);
    float2 w = (((f_1 * f_1) * f_1) * ((f_1 * ((f_1 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e23 = stoneNoiseGrad(c_2, f_1);
    const float _e32 = stoneNoiseGrad((c_2 + float2(1.0, 0.0)), (f_1 - float2(1.0, 0.0)));
    const float _e43 = stoneNoiseGrad((c_2 + float2(0.0, 1.0)), (f_1 - float2(0.0, 1.0)));
    const float _e52 = stoneNoiseGrad((c_2 + float2(1.0, 1.0)), (f_1 - float2(1.0, 1.0)));
    float n = lerp(lerp(_e23, _e32, w.x), lerp(_e43, _e52, w.x), w.y);
    return clamp((0.5 + (0.9 * n)), 0.0, 1.0);
}

int2 beside(int k_1)
{
    return int2(((k_1 < int(2)) ? ((k_1 == int(0)) ? int(1) : int(-1)) : int(0)), ((k_1 >= int(2)) ? ((k_1 == int(2)) ? int(1) : int(-1)) : int(0)));
}

float vnoise(float2 p_2)
{
    float2 c_3 = floor(p_2);
    float2 f_2 = frac(p_2);
    float2 w_1 = ((f_2 * f_2) * ((3.0).xx - (2.0 * f_2)));
    const float _e10 = hash12_(c_3);
    const float _e15 = hash12_((c_3 + float2(1.0, 0.0)));
    const float _e22 = hash12_((c_3 + float2(0.0, 1.0)));
    const float _e27 = hash12_((c_3 + float2(1.0, 1.0)));
    return lerp(lerp(_e10, _e15, w_1.x), lerp(_e22, _e27, w_1.x), w_1.y);
}

float4 worley(float2 p_3)
{
    float f1_ = 9.0;
    float f2_ = 9.0;
    float2 off = (0.0).xx;
    int y = int(-1);
    int x = (int)0;

    float2 c_4 = floor(p_3);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            int _e48 = y;
            y = asint(asuint(_e48) + asuint(int(1)));
        }
        loop_init = false;
        int _e11 = y;
        if ((_e11 <= int(1))) {
        } else {
            break;
        }
        {
            x = int(-1);
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    int _e45 = x;
                    x = asint(asuint(_e45) + asuint(int(1)));
                }
                loop_init_1 = false;
                int _e16 = x;
                if ((_e16 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e19 = x;
                    int _e21 = y;
                    float2 g = (c_4 + float2(float(_e19), float(_e21)));
                    const float _e25 = hash12_(g);
                    const float _e29 = hash12_((g + (17.3).xx));
                    float2 q_1 = (((g + (float2(_e25, _e29) * 0.85)) + (0.075).xx) - p_3);
                    float d = length(q_1);
                    float _e39 = f1_;
                    if ((d < _e39)) {
                        float _e41 = f1_;
                        f2_ = _e41;
                        f1_ = d;
                        off = q_1;
                    } else {
                        float _e42 = f2_;
                        if ((d < _e42)) {
                            f2_ = d;
                        }
                    }
                }
            }
        }
    }
    float _e50 = f1_;
    float _e51 = f2_;
    float2 _e52 = off;
    return float4(_e50, _e51, _e52);
}

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

float2 stoneShade(float2 uv, float h0_, float order, float ppu, float3 toLight)
{
    bool local_1 = (bool)0;
    float shadow = 0.0;
    int k_2 = int(1);
    float occl = 0.0;
    int k_3 = int(0);

    float reach = (0.09 * ppu);
    float fade = smoothstep(1.5, 4.0, reach);
    if (!((fade <= 0.0))) {
        local_1 = (order <= 0.0);
    } else {
        local_1 = true;
    }
    bool _e18 = local_1;
    if (_e18) {
        return (1.0).xx;
    }
    float2 px = ((1.0).xx / float2(NagaDimensions2D(stoneTop)));
    float2 dir = normalize(toLight.xy);
    float rise = max((toLight.z / length(toLight.xy)), 1.0);
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            int _e81 = k_2;
            k_2 = asint(asuint(_e81) + asuint(int(1)));
        }
        loop_init_2 = false;
        int _e39 = k_2;
        if ((_e39 <= int(8))) {
        } else {
            break;
        }
        {
            int _e42 = k_2;
            float d_1 = ((reach * float(_e42)) / 8.0);
            float2 q_2 = (uv + ((dir * d_1) * px));
            float4 _e53 = stoneTex.SampleLevel(samp, q_2, 0.0);
            float oq = (_e53.w - 1.0);
            float4 _e60 = stoneTop.SampleLevel(samp, q_2, 0.0);
            float hq = max(_e60.z, (h0_ + (0.1 * reach)));
            float _e66 = shadow;
            shadow = max(_e66, ((oq > (order + 0.001)) ? smoothstep(0.0, (0.35 * reach), ((hq - h0_) - (d_1 * rise))) : 0.0));
        }
    }
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            int _e138 = k_3;
            k_3 = asint(asuint(_e138) + asuint(int(1)));
        }
        loop_init_3 = false;
        int _e87 = k_3;
        if ((_e87 < int(12))) {
        } else {
            break;
        }
        {
            int _e90 = k_3;
            float a = (float(_e90) * 0.5235988);
            int _e94 = k_3;
            float d_2 = (reach * (((_e94 & int(1)) == int(1)) ? 1.0 : 0.5));
            float2 q_3 = (uv + ((float2(cos(a), sin(a)) * d_2) * px));
            float4 _e112 = stoneTex.SampleLevel(samp, q_3, 0.0);
            float oq_1 = (_e112.w - 1.0);
            float4 _e119 = stoneTop.SampleLevel(samp, q_3, 0.0);
            float hq_1 = max(_e119.z, (h0_ + (0.1 * reach)));
            float _e125 = occl;
            occl = (_e125 + ((oq_1 > (order + 0.001)) ? clamp(((hq_1 - h0_) / d_2), 0.0, 1.0) : 0.0));
        }
    }
    float _e140 = shadow;
    float _e146 = occl;
    return float2((1.0 - ((0.8 * _e140) * fade)), (1.0 - (((0.6 * _e146) / 12.0) * fade)));
}

float glint(float hv, float p_4, float gloss)
{
    float q_4 = (p_4 * lerp(0.12, 1.0, gloss));
    return ((pow(max(hv, 0.0), q_4) * (q_4 + 2.0)) / (p_4 + 2.0));
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float3 boulder(float2 uv_1, float2 wp, float ppu_1)
{
    float4 c_1 = (float4)0;
    float order_1 = (float)0;
    float4 s = (float4)0;
    float sw = (float)0;
    int k_4 = int(0);
    float3 lit_ = (float3)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    float2 relief = (0.0).xx;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    float tone = (float)0;
    bool local_7 = (bool)0;
    float3 col = (float3)0;
    bool local_8 = (bool)0;
    float3 lit_1 = (float3)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;

    float4 _e6 = stoneTex.SampleLevel(samp, uv_1, 0.0);
    c_1 = _e6;
    float _e9 = c_1.w;
    if ((_e9 <= 0.0)) {
        return (0.0).xxx;
    }
    float _e15 = c_1.w;
    order_1 = max((_e15 - 1.0), 0.0);
    float _e22 = c_1.w;
    float cover = min(_e22, 1.0);
    float4 _e25 = c_1;
    c_1 = float4((_e25.xyz / (cover).xxx), cover);
    float4 _e33 = stoneTop.SampleLevel(samp, uv_1, 0.0);
    s = _e33;
    float4 _e35 = s;
    float _e40 = s.w;
    s = float4((_e35.xyz / (cover).xxx), _e40);
    float2 st = float2(NagaDimensions2D(stoneTop));
    int2 at = naga_f2i32(clamp((uv_1 * st), (0.0).xx, (st - (1.0).xx)));
    float4 _e55 = stoneTop.Load(int3(at, int(0)));
    sw = _e55.w;
    if ((cover < 1.0)) {
        int2 lim = asint(asuint(naga_f2i32(st)) - asuint((int(1)).xx));
        uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
        bool loop_init_4 = true;
        while(true) {
            if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
            loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
            if (!loop_init_4) {
                int _e95 = k_4;
                k_4 = asint(asuint(_e95) + asuint(int(1)));
            }
            loop_init_4 = false;
            int _e66 = k_4;
            if ((_e66 < int(4))) {
            } else {
                break;
            }
            {
                int _e69 = k_4;
                const int2 _e70 = beside(_e69);
                int2 q_5 = clamp(asint(asuint(at) + asuint(_e70)), (int(0)).xx, lim);
                float4 n_1 = stoneTop.Load(int3(q_5, int(0)));
                float _e79 = sw;
                if ((n_1.w > _e79)) {
                    sw = n_1.w;
                    float _e84 = s.w;
                    s = float4(n_1.xyz, _e84);
                    float4 _e88 = stoneTex.Load(int3(q_5, int(0)));
                    order_1 = max((_e88.w - 1.0), 0.0);
                }
            }
        }
    }
    float _e97 = sw;
    uint flags = naga_f2u32(floor((_e97 + 0.01)));
    float fine = smoothstep(120.0, 400.0, ppu_1);
    if (((flags & 4u) != 0u)) {
        float _e109 = sw;
        float fuel = ((_e109 - float(flags)) / 0.45);
        float4 _e114 = s;
        float3 n_2 = normalize(float3(-(_e114.xy), 1.0));
        float3 light = float3(-0.45112923, -0.5513802, 0.7017566);
        const float _e139 = glint(max(dot(n_2, normalize((light + float3(0.0, 0.0, 1.0)))), 0.0), 18.0, smoothstep(3.0, 12.0, (0.02 * ppu_1)));
        float4 _e140 = c_1;
        float4 _e150 = c_1;
        lit_ = ((_e140.xyz * (0.25 + (0.65 * max(dot(n_2, light), 0.0)))) + ((lerp(_e150.xyz, float3(1.0, 0.95, 0.8), 0.3) * _e139) * 1.8));
        const float _e165 = vnoise((wp * 30.0));
        float flick = (0.85 + (0.15 * _e165));
        float3 _e170 = lit_;
        float _e176 = s.z;
        lit_ = (_e170 + (((float3(1.0, 0.38, 0.08) * (0.01 + (0.32 * _e176))) * fuel) * flick));
        if (((flags & 2u) != 0u)) {
            float3 _e189 = lit_;
            lit_ = ((_e189 * 1.4) + float3(0.05, 0.04, 0.02));
        }
        float3 _e197 = lit_;
        float _e199 = c_1.w;
        return ((_e197 * _e199) * 1.3);
    }
    uint mat = ((flags >> 3u) & 7u);
    if (!((mat == 0u))) {
        local_2 = (mat == 5u);
    } else {
        local_2 = true;
    }
    bool _e215 = local_2;
    if (!(_e215)) {
        local_3 = (mat == 7u);
    } else {
        local_3 = true;
    }
    bool glass = local_3;
    bool bio = (mat >= 4u);
    float reliefBio = (bio ? 0.3 : 1.0);
    if (!(glass)) {
        local_4 = (mat == 2u);
    } else {
        local_4 = true;
    }
    bool _e234 = local_4;
    float reliefK = (fine * (_e234 ? 0.0 : reliefBio));
    if ((reliefK > 0.0)) {
        const float _e245 = stoneNoise((wp * 40.0));
        const float _e253 = stoneNoise(((wp * 40.0) + (7.3).xx));
        const float _e261 = stoneNoise((wp * 140.0));
        const float _e269 = stoneNoise(((wp * 140.0) + (3.1).xx));
        relief = (reliefK * ((0.35 * float2((_e245 - 0.5), (_e253 - 0.5))) + (0.25 * float2((_e261 - 0.5), (_e269 - 0.5)))));
    }
    float4 _e277 = s;
    float2 _e280 = relief;
    float3 n_3 = normalize(float3((-(_e277.xy) + _e280), 1.0));
    float3 light_1 = float3(-0.55700666, -0.6582806, 0.5063697);
    float _e290 = s.z;
    float _e291 = order_1;
    const float2 _e292 = stoneShade(uv_1, _e290, _e291, ppu_1, light_1);
    float diffuse = (max(dot(n_3, light_1), 0.0) * _e292.x);
    float hv_1 = (max(dot(n_3, normalize((light_1 + float3(0.0, 0.0, 1.0)))), 0.0) * _e292.x);
    float _e310 = order_1;
    float tuck = (_e292.y * lerp(1.0, lerp(0.3, 1.0, smoothstep(0.35, 0.8, _e310)), (1.0 - smoothstep(1.5, 4.0, (0.09 * ppu_1)))));
    float _e327 = sw;
    float edge = ((_e327 - float(flags)) / 0.45);
    float gloss_1 = smoothstep(4.0, 20.0, (0.2 * ppu_1));
    if (!(glass)) {
        local_5 = bio;
    } else {
        local_5 = true;
    }
    bool _e344 = local_5;
    float mid = (smoothstep(25.0, 90.0, ppu_1) * (_e344 ? 0.4 : 1.0));
    const float _e351 = stoneNoise((wp * 6.0));
    if (!(glass)) {
        local_6 = bio;
    } else {
        local_6 = true;
    }
    bool _e360 = local_6;
    tone = (1.0 + ((0.12 * (_e351 - 0.5)) * (_e360 ? 0.4 : 1.0)));
    if ((mid > 0.0)) {
        float _e370 = tone;
        if (!(glass)) {
            local_7 = bio;
        } else {
            local_7 = true;
        }
        bool _e379 = local_7;
        const float _e387 = stoneNoise((wp * 18.0));
        tone = (_e370 + (((0.12 * mid) + ((0.18 * fine) * (_e379 ? 0.4 : 1.0))) * (_e387 - 0.5)));
        float _e392 = tone;
        const float _e400 = stoneNoise(((wp * 47.0) + (3.7).xx));
        tone = (_e392 + ((0.16 * mid) * (_e400 - 0.5)));
    }
    float4 _e405 = c_1;
    float _e407 = tone;
    col = (_e405.xyz * _e407);
    if ((fine > 0.0)) {
        local_8 = (mat == 3u);
    } else {
        local_8 = false;
    }
    bool _e417 = local_8;
    if (_e417) {
        if (((flags & 1u) != 0u)) {
            const float4 _e424 = worley((wp * 55.0));
            const float _e430 = hash12_(floor(((wp * 55.0) + _e424.zw)));
            const float _e441 = hash12_((floor(((wp * 55.0) + _e424.zw)) + (3.3).xx));
            float size = (0.04 + ((0.14 * _e430) * _e441));
            const float _e454 = stoneNoise((wp * 5.0));
            float pit = (((1.0 - smoothstep((size * 0.7), size, _e424.x)) * fine) * smoothstep(0.3, 0.65, _e454));
            float side = dot(normalize((_e424.zw + (1e-5).xx)), normalize(light_1.xy));
            float3 _e467 = col;
            col = (_e467 * (1.0 + (pit * ((0.35 * side) - 0.3))));
        } else {
            const float4 _e478 = worley((wp * 120.0));
            float3 _e479 = col;
            float3 _e480 = col;
            const float _e496 = hash12_(floor(((wp * 120.0) + _e478.zw)));
            col = (_e479 + ((((_e480 * 0.7) * fine) * (1.0 - smoothstep(0.0, 0.12, _e478.x))) * step(0.88, _e496)));
        }
    }
    if (glass) {
        float fres = (1.0 - n_3.z);
        float exitL = (max(dot(normalize((n_3.xy + (1e-5).xx)), -(normalize(light_1.xy))), 0.0) * fres);
        float3 _e517 = col;
        const float _e538 = glint(hv_1, 80.0, gloss_1);
        const float _e544 = stoneNoise((wp * 30.0));
        lit_1 = (((_e517 * (((0.25 + ((0.75 * diffuse) / (0.35 + diffuse))) + (0.3 * exitL)) + (0.25 * fres))) * tuck) + (((float3(0.95, 0.97, 1.0) * _e538) * 0.08) * (0.4 + (0.6 * _e544))));
    } else {
        if ((mat == 2u)) {
            float3 _e553 = col;
            const float _e563 = glint(hv_1, 40.0, gloss_1);
            lit_1 = (((_e553 * (0.2 + (0.85 * diffuse))) * tuck) + ((0.22).xxx * _e563));
        } else {
            if (!((mat == 1u))) {
                local_9 = (mat == 4u);
            } else {
                local_9 = true;
            }
            bool _e574 = local_9;
            if (!(_e574)) {
                local_10 = (mat == 6u);
            } else {
                local_10 = true;
            }
            bool chalk = local_10;
            float3 _e582 = col;
            if (!(chalk)) {
                local_11 = ((flags & 1u) != 0u);
            } else {
                local_11 = true;
            }
            bool _e602 = local_11;
            const float _e608 = glint(hv_1, 28.0, gloss_1);
            float3 _e610 = col;
            lit_1 = (((_e582 * (chalk ? (0.4 + (1.15 * diffuse)) : (0.15 + (1.0 * diffuse)))) * tuck) + ((((_e602 ? 0.08 : 0.25)).xxx * _e608) * dot(_e610, (0.33).xxx)));
        }
    }
    float scatterMat = ((mat == 2u) ? 0.06 : 0.14);
    float scatter = ((((edge * edge) * edge) * (glass ? 0.4 : scatterMat)) * 0.6);
    float3 _e628 = lit_1;
    float3 _e629 = col;
    float3 _e630 = col;
    lit_1 = (_e628 + ((lerp(_e629, (dot(_e630, (0.33).xxx)).xxx, 0.5) * scatter) * tuck));
    const float _e642 = stoneNoise((wp * 135.0));
    float qGlint = (((pow((max((_e642 - 0.68), 0.0) / 0.32), 3.0) * fine) * tuck) * (0.25 + (0.75 * diffuse)));
    float3 _e658 = lit_1;
    float3 _e659 = col;
    float3 _e660 = col;
    lit_1 = (_e658 + ((lerp(_e659, (dot(_e660, (0.33).xxx)).xxx, 0.35) * qGlint) * 0.07));
    if (((flags & 2u) != 0u)) {
        float3 _e675 = lit_1;
        lit_1 = (((_e675 * 1.5) + float3(0.05, 0.04, 0.02)) + (float3(0.35, 0.3, 0.2) * smoothstep(0.7, 1.0, edge)));
    }
    float3 _e692 = lit_1;
    float _e694 = c_1.w;
    return ((_e692 * _e694) * 1.3);
}

float4 fsStoneCache(FragmentInput_fsStoneCache fragmentinput_fsstonecache) : SV_Target0
{
    VO i = { float4(fragmentinput_fsstonecache.pos.xyz, 1.0 / fragmentinput_fsstonecache.pos.w), fragmentinput_fsstonecache.uv_2 };
    float sa = (float)0;
    bool local = (bool)0;
    int k = int(0);

    float2 st_1 = float2(NagaDimensions2D(stoneTex));
    int2 at_1 = naga_f2i32(i.pos.xy);
    float4 _e9 = stoneTex.Load(int3(at_1, int(0)));
    sa = _e9.w;
    float _e12 = sa;
    if ((_e12 > 0.0)) {
        float _e17 = sa;
        local = (_e17 <= 1.0);
    } else {
        local = false;
    }
    bool _e21 = local;
    if (_e21) {
        uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
        bool loop_init_5 = true;
        while(true) {
            if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
            loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
            if (!loop_init_5) {
                int _e44 = k;
                k = asint(asuint(_e44) + asuint(int(1)));
            }
            loop_init_5 = false;
            int _e24 = k;
            if ((_e24 < int(4))) {
            } else {
                break;
            }
            {
                float _e27 = sa;
                int _e29 = k;
                const int2 _e30 = beside(_e29);
                float4 _e40 = stoneTex.Load(int3(clamp(asint(asuint(at_1) + asuint(_e30)), (int(0)).xx, asint(asuint(naga_f2i32(st_1)) - asuint((int(1)).xx))), int(0)));
                sa = max(_e27, _e40.w);
            }
        }
    }
    float2 _e49 = microView.cam;
    float2 _e54 = microView.res;
    float _e60 = microView.ppu;
    float _e66 = microView.ppu;
    const float3 _e67 = boulder(i.uv, (_e49 + ((i.pos.xy - (_e54 * 0.5)) / (_e60).xx)), _e66);
    float _e68 = sa;
    float _e69 = sa;
    return float4(_e67, ((_e69 > 1.0) ? _e68 : 0.0));
}
