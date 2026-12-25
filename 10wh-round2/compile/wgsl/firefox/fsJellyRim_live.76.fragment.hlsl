struct View {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float pointGain;
    float lineGain;
    float linkR;
    float time;
    uint selId;
    float matterGain;
    uint focusOn;
    uint roleMask;
    uint stateMode;
    float mute;
    uint memberKind;
    uint memberN;
    uint detail;
    uint culled;
    float splat;
    float tightFrom;
    float level;
    uint flags;
    float interiorFrom;
    float tightSpan;
    float4 tide[4];
    float4 tidePh;
    float4 sun;
    float4 lamp;
    float4 crumble[4];
    float bond;
    uint jellyStamp;
    uint jellyCols;
    uint wraps;
    float4 needle;
    float simT;
    float shownLag;
    float anim;
    float simRec;
};

struct PointOut {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

static const float2 TO_LIGHT = float2(-0.633, -0.774);
static const float2 JELLY_NECK = float2(1.2, 0.5);
static const float2 JELLY_RIM = float2(150.0, 350.0);
static const float3 JELLY_TINT = float3(0.8, 0.93, 1.12);
static const float3 JELLY_MILK = float3(0.92, 0.96, 1.03);

cbuffer view : register(b0) { View view; }
Texture2D<float4> jellyField : register(t29);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState jellySamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[30]];
Texture2D<float4> jellyFx : register(t33);
Texture2D<float4> jellyNoiseTex : register(t35);
static const SamplerState jellyNoiseSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[36]];
Texture2D<float4> jellyMat : register(t37);

struct FragmentInput_fsJellyRim {
    float4 pos_1 : SV_Position;
};

float sqr(float x)
{
    return (x * x);
}

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float jellySpeckLayer(float2 mp, float freq, float time, uint salt, float occ, float sizePx, float ppu)
{
    float acc = 0.0;
    int dy = int(0);
    int dx = (int)0;

    float2 p = (mp * freq);
    int2 base = naga_f2i32(floor((p - (0.5).xx)));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            int _e116 = dy;
            dy = asint(asuint(_e116) + asuint(int(1)));
        }
        loop_init = false;
        int _e17 = dy;
        if ((_e17 <= int(1))) {
        } else {
            break;
        }
        {
            dx = int(0);
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    int _e113 = dx;
                    dx = asint(asuint(_e113) + asuint(int(1)));
                }
                loop_init_1 = false;
                int _e22 = dx;
                if ((_e22 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e25 = dx;
                    int _e26 = dy;
                    int2 cell = asint(asuint(base) + asuint(int2(_e25, _e26)));
                    const uint _e39 = pcgHash((((asuint(cell.x) * 374761393u) ^ (asuint(cell.y) * 668265263u)) ^ salt));
                    float h1_ = (float((_e39 & 65535u)) * 1.5258789e-5);
                    if ((h1_ > occ)) {
                        continue;
                    }
                    float h2_ = (float((_e39 >> 16u)) * 1.5258789e-5);
                    const float _e53 = renderHash((_e39 ^ 2654435769u));
                    const float _e56 = renderHash((_e39 ^ 1367130551u));
                    float driftSpd = (0.28 + (0.48 * _e53));
                    float ph = (_e56 * 6.2831855);
                    float2 jitter = (float2((0.18 + (0.64 * h2_)), (0.18 + (0.64 * _e53))) + (float2(sin(((time * driftSpd) + ph)), cos((((time * driftSpd) * 0.83) + (ph * 1.37)))) * 0.11));
                    float dPx = (length((p - (float2(cell) + jitter))) * (ppu / freq));
                    float rPx = (sizePx * (0.55 + (0.9 * _e56)));
                    float bright = (0.22 + ((0.78 * _e56) * _e56));
                    float _e102 = acc;
                    acc = (_e102 + (exp((-((dPx * dPx)) / max((rPx * rPx), 0.35))) * bright));
                }
            }
        }
    }
    float _e118 = acc;
    return min(_e118, 1.35);
}

PointOut ConstructPointOut(float4 arg0, float4 arg1) {
    PointOut ret = (PointOut)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

PointOut fsJellyRim(FragmentInput_fsJellyRim fragmentinput_fsjellyrim)
{
    float4 pos = float4(fragmentinput_fsjellyrim.pos_1.xyz, 1.0 / fragmentinput_fsjellyrim.pos_1.w);
    bool local = (bool)0;
    float3 light = (float3)0;
    float3 hairOut = (0.0).xxx;
    float cloudTint = 0.0;
    float cloudMilk = 0.0;
    float rimTint = 0.0;
    float rimMilk = 0.0;
    float hairline = 0.0;
    float speckFine = 0.0;
    float speckSoft = 0.0;

    float2 _e4 = view.res;
    float2 uv = (pos.xy / _e4);
    float4 f = jellyField.SampleLevel(jellySamp, uv, 0.0);
    float4 fx = jellyFx.SampleLevel(jellySamp, uv, 0.0);
    float fluid = (1.0 - exp((-(max(fx.x, 0.0)) * 1.5)));
    bool hull = (f.x >= 0.066);
    if (!(hull)) {
        local = (fluid < 0.003);
    } else {
        local = false;
    }
    bool _e32 = local;
    if (_e32) {
        discard;
    }
    float _e35 = view.ppu;
    float shown = smoothstep(20.0, 40.0, _e35);
    float2 _e41 = view.cam;
    float2 _e45 = view.res;
    float _e51 = view.ppu;
    float2 wp = (_e41 + ((pos.xy - (0.5 * _e45)) / (_e51).xx));
    float4 mat = jellyMat.SampleLevel(jellySamp, uv, 0.0);
    float2 disp = ((mat.z > 0.0001) ? (mat.xy / (mat.z).xx) : (0.0).xx);
    float2 mp_1 = (wp - disp);
    float2x2 rotM = float2x2(float2(0.8, -0.6), float2(0.6, 0.8));
    float _e79 = view.anim;
    float _e85 = view.anim;
    float2 drift = (float2(sin((_e79 * 0.14)), cos((_e85 * 0.11))) * 0.012);
    float4 n0_ = jellyNoiseTex.SampleLevel(jellyNoiseSamp, ((mp_1 * 0.85) + drift), 0.0);
    float2 warp = ((n0_.yz - (0.5).xx) * 0.095);
    float4 n1_ = jellyNoiseTex.SampleLevel(jellyNoiseSamp, (((mul(mp_1, rotM) * 2.13) + warp) - (drift * 0.6)), 0.0);
    float fluidMottle = (0.62 + ((0.72 * n0_.x) * (0.65 + (0.35 * n1_.w))));
    float _e133 = view.pointGain;
    light = (lerp(JELLY_TINT, JELLY_MILK, 0.55) * (((_e133 * shown) * fluidMottle) * ((0.027 * fluid) + (((0.045 * fluid) * (1.0 - fluid)) * 4.0))));
    if (hull) {
        float gradLen = length(f.yz);
        float slope = max(gradLen, 0.001);
        float _e159 = view.linkR;
        const float _e168 = sqr(clamp((1.0 - ((gradLen * _e159) / 1.2)), 0.0, 1.0));
        float neck = ((0.5 * _e168) * smoothstep(0.92, 0.5, f.x));
        float level = (0.3 + neck);
        float _e182 = view.ppu;
        float s_1 = (((f.x - level) / slope) * _e182);
        float _e188 = view.ppu;
        float toRim = smoothstep(150.0, 350.0, _e188);
        float rimWob = (((((n0_.x - 0.5) * 0.022) + ((n1_.x - 0.5) * 0.011)) + ((n1_.w - 0.5) * 0.005)) * (0.45 + (0.55 * toRim)));
        float _e214 = view.ppu;
        float sOrg = (s_1 + (rimWob * _e214));
        float2 outRaw = ((-(f.yz) / (max(gradLen, 0.45)).xx) + ((((n0_.yz - (0.5).xx) * 0.48) + ((n1_.yz - (0.5).xx) * 0.3)) * (0.35 + (0.65 * toRim))));
        float outLen = length(outRaw);
        float2 outOrg = ((outLen > 0.0001) ? (outRaw / (outLen).xx) : (0.0).xx);
        const float _e256 = sqr((0.5 + (0.5 * dot(outOrg, TO_LIGHT))));
        float lit_ = lerp(0.62, (0.34 + (0.66 * _e256)), smoothstep(0.05, 0.45, gradLen));
        float _e268 = view.ppu;
        float softEdge = max(2.2, (0.016 * _e268));
        float inside = (1.0 / (1.0 + exp(-(clamp(((2.2 * sOrg) / softEdge), -30.0, 30.0)))));
        float depth = max(((f.x - 0.3) + (rimWob * min(gradLen, 2.5))), 0.0);
        float mottle = clamp((((0.28 + (0.92 * n0_.x)) + (0.42 * (n1_.x - 0.5))) + (0.28 * (n1_.w - 0.5))), 0.16, 1.52);
        float swirl = clamp(((0.38 + (0.74 * n1_.x)) + (0.34 * n0_.w)), 0.18, 1.44);
        float rimShelf = exp((-(depth) / 0.42));
        float milkBody = (((inside * (0.021 + (0.032 * rimShelf))) * mottle) * swirl);
        if ((toRim < 1.0)) {
            float limb = ((inside * exp((-(depth) / 0.35))) * (0.72 + (0.52 * n0_.x)));
            cloudMilk = (milkBody * 0.85);
            cloudTint = ((0.03 * limb) * (0.55 + (0.45 * lit_)));
        }
        if ((toRim > 0.0)) {
            float _e373 = view.ppu;
            float hairBase = clamp((_e373 * 0.002), 0.85, 2.8);
            float hairVar = (hairBase * (0.68 + (0.68 * n1_.w)));
            float along = clamp(((0.46 + (0.74 * n1_.x)) + (0.3 * (n0_.w - 0.5))), 0.22, 1.42);
            float line_ = (exp((-((sOrg * sOrg)) / (hairVar * hairVar))) * along);
            float fringe = ((exp((-((sOrg * sOrg)) / ((hairBase * hairBase) * 9.0))) * (0.45 + (0.55 * n0_.w))) * (0.55 + (0.45 * lit_)));
            float _e425 = view.ppu;
            float lamOff = (clamp((_e425 * 0.014), 3.5, 16.0) * (0.76 + (0.48 * n0_.x)));
            float sLam = (sOrg - lamOff);
            float lamina = ((((inside * smoothstep(0.45, 0.12, depth)) * exp((-((sLam * sLam)) / ((hairBase * hairBase) * 5.2)))) * (0.35 + (0.65 * n1_.w))) * (0.55 + (0.45 * lit_)));
            float fibril = (((pow((0.5 + (0.5 * sin((((depth * 22.0) + ((n0_.x - 0.5) * 9.5)) + ((n1_.x - 0.5) * 4.5))))), 2.4) * inside) * exp((-(depth) / 0.32))) * (0.35 + (0.65 * n1_.w)));
            float _e503 = view.ppu;
            float speckMask = (smoothstep(3.5, 13.0, sOrg) * smoothstep(210.0, 480.0, _e503));
            if ((speckMask > 0.005)) {
                float2 mpW = (mp_1 + (warp * 0.28));
                float _e516 = view.anim;
                float _e522 = view.ppu;
                const float _e523 = jellySpeckLayer(mpW, 26.0, _e516, 2654435769u, 0.3, 1.05, _e522);
                speckFine = (_e523 * speckMask);
                float _e529 = view.anim;
                float _e537 = view.ppu;
                const float _e538 = jellySpeckLayer(mul(mpW, rotM), 12.5, (_e529 * 0.65), 1367130551u, 0.16, 2.5, _e537);
                speckSoft = (_e538 * speckMask);
            }
            hairline = (((0.19 * line_) + (0.042 * lamina)) * lit_);
            float _e546 = hairline;
            float _e550 = speckFine;
            rimTint = ((_e546 + (0.034 * fringe)) + (0.068 * _e550));
            float _e557 = speckSoft;
            rimMilk = (((milkBody + (0.03 * fibril)) + (0.036 * _e557)) + (((0.02 * inside) * exp((-(depth) / 0.26))) * (0.5 + (0.5 * n1_.x))));
        }
        float flash = clamp((fx.y / max(f.x, 0.001)), 0.0, 1.0);
        float boost = (1.0 + (3.0 * flash));
        float fade = (clamp((f.w / f.x), 0.0, 1.0) * shown);
        float _e597 = view.pointGain;
        float3 tintGain = (JELLY_TINT * (_e597 * fade));
        float _e603 = view.pointGain;
        float3 milkGain = (JELLY_MILK * (_e603 * fade));
        float3 _e606 = light;
        float _e607 = cloudTint;
        float _e608 = rimTint;
        float _e616 = cloudMilk;
        float _e617 = rimMilk;
        light = (_e606 + ((tintGain * ((lerp(_e607, _e608, toRim) * boost) + ((0.06 * flash) * inside))) + (milkGain * (lerp(_e616, _e617, toRim) * boost))));
        float _e623 = hairline;
        hairOut = (tintGain * ((_e623 * toRim) * boost));
    }
    float3 _e627 = light;
    float3 _e630 = hairOut;
    const PointOut pointout = ConstructPointOut(float4(_e627, 0.0), float4(_e630, 0.0));
    return pointout;
}
