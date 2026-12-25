struct EvView {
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
};

struct EvVO {
    float4 pos : SV_Position;
    float2 local : LOC0;
    nointerpolation float4 info : LOC1;
    nointerpolation float3 tCol : LOC2;
    nointerpolation uint evFlags : LOC3;
};

struct EvPO {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

static const uint EV_KILL = 1u;
static const uint EV_GRAZED = 2u;
static const uint EV_BITE = 3u;
static const uint EV_SCAVENGE = 4u;
static const uint EV_SPARK = 13u;

cbuffer view : register(b6) { EvView view; }

struct FragmentInput_fsEvent {
    float2 local_2 : LOC0;
    nointerpolation float4 info : LOC1;
    nointerpolation float3 tCol : LOC2;
    nointerpolation uint evFlags : LOC3;
    float4 pos : SV_Position;
};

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

float3 evCellWhite(float3 col)
{
    return lerp(col, ((max(dot(col, float3(0.2126, 0.7152, 0.0722)), 0.16)).xxx * float3(0.89, 1.0, 1.26)), 0.62);
}

EvPO ConstructEvPO(float4 arg0, float4 arg1) {
    EvPO ret = (EvPO)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

EvPO fsEvent(FragmentInput_fsEvent fragmentinput_fsevent)
{
    EvVO i = { float4(fragmentinput_fsevent.pos.xyz, 1.0 / fragmentinput_fsevent.pos.w), fragmentinput_fsevent.local_2, fragmentinput_fsevent.info, fragmentinput_fsevent.tCol, fragmentinput_fsevent.evFlags };
    float3 rgb = (0.0).xxx;
    bool local = (bool)0;
    uint k = 0u;
    uint k_1 = 0u;
    uint k_2 = 0u;
    bool local_1 = (bool)0;
    uint k_3 = 0u;

    uint ev = (i.evFlags & 31u);
    float u = i.info.x;
    float tR = max(i.info.y, 0.01);
    float seed = i.info.z;
    float pxScale = i.info.w;
    float lod = smoothstep(8.0, 18.0, pxScale);
    float _e19 = view.ppu;
    float pxW = (1.0 / max(_e19, 1.0));
    float aaW = max(0.0012, (pxW * 0.85));
    float2 p = i.local;
    const float3 _e30 = evCellWhite(i.tCol);
    uint baseS = naga_f2u32((seed * 65535.0));
    if (!((ev == EV_BITE))) {
        local = (ev == EV_GRAZED);
    } else {
        local = true;
    }
    bool _e45 = local;
    if (_e45) {
        uint count = ((ev == EV_GRAZED) ? 8u : 5u);
        float drag = (1.0 - exp((-(u) * 2.8)));
        uint2 loop_bound = uint2(4294967295u, 4294967295u);
        bool loop_init = true;
        while(true) {
            if (all(loop_bound == uint2(0u, 0u))) { break; }
            loop_bound -= uint2(loop_bound.y == 0u, 1u);
            if (!loop_init) {
                uint _e164 = k;
                k = (_e164 + 1u);
            }
            loop_init = false;
            uint _e59 = k;
            if ((_e59 < count)) {
            } else {
                break;
            }
            {
                uint _e61 = k;
                const float _e67 = renderHash(((baseS + (_e61 * 97u)) + 11u));
                uint _e68 = k;
                const float _e74 = renderHash(((baseS + (_e68 * 211u)) + 53u));
                uint _e75 = k;
                const float _e81 = renderHash(((baseS + (_e75 * 337u)) + 7u));
                float ang = ((_e67 - 0.5) * 2.0);
                float reach = (tR * (0.04 + ((0.2 + (0.28 * _e74)) * drag)));
                float2 jit = (float2(sin(((u * 9.0) + (_e67 * 37.0))), cos(((u * 8.5) + (_e74 * 41.0)))) * ((tR * 0.045) * u));
                float2 at = ((float2(cos(ang), sin(ang)) * reach) + jit);
                float r = clamp((pxW * (0.95 + (0.85 * _e81))), (tR * 0.012), (tR * 0.036));
                float d = length((p - at));
                float env = (smoothstep(0.04, 0.16, u) * (1.0 - smoothstep((0.4 + (0.45 * _e74)), 1.0, u)));
                float dotS = (smoothstep((r + aaW), (r * 0.2), d) * env);
                float coreS = (smoothstep(((r * 0.55) + (aaW * 0.5)), 0.0, d) * env);
                float3 _e153 = rgb;
                rgb = (_e153 + (((i.tCol * dotS) * 0.65) + ((_e30 * coreS) * 0.72)));
            }
        }
    } else {
        if ((ev == EV_KILL)) {
            float uL = clamp(((u - 0.14) / 0.86), 0.0, 1.0);
            if ((uL > 0.0)) {
                float drag_1 = (1.0 - exp((-(uL) * 2.6)));
                uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
                bool loop_init_1 = true;
                while(true) {
                    if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                    loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                    if (!loop_init_1) {
                        uint _e295 = k_1;
                        k_1 = (_e295 + 1u);
                    }
                    loop_init_1 = false;
                    uint _e185 = k_1;
                    if ((_e185 < 14u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e188 = k_1;
                        const float _e194 = renderHash(((baseS + (_e188 * 131u)) + 7u));
                        uint _e195 = k_1;
                        const float _e201 = renderHash(((baseS + (_e195 * 257u)) + 19u));
                        uint _e202 = k_1;
                        const float _e208 = renderHash(((baseS + (_e202 * 409u)) + 31u));
                        float cone = ((_e208 > 0.58) ? 2.25 : 0.95);
                        float ang_1 = ((_e194 - 0.5) * cone);
                        float reach_1 = (tR * (0.04 + ((0.34 + (0.88 * _e201)) * drag_1)));
                        float2 jit_1 = (float2(sin(((uL * 10.0) + (_e194 * 43.0))), cos(((uL * 9.2) + (_e201 * 39.0)))) * ((tR * 0.055) * uL));
                        float2 at_1 = ((float2(cos(ang_1), sin(ang_1)) * reach_1) + jit_1);
                        float r_1 = clamp((pxW * (0.85 + (0.75 * _e208))), (tR * 0.011), (tR * 0.03));
                        float d_1 = length((p - at_1));
                        float env_1 = (smoothstep(0.0, 0.1, uL) * (1.0 - smoothstep((0.42 + (0.48 * _e201)), 1.0, uL)));
                        float dotS_1 = (smoothstep((r_1 + aaW), (r_1 * 0.2), d_1) * env_1);
                        float coreS_1 = (smoothstep(((r_1 * 0.55) + (aaW * 0.5)), 0.0, d_1) * env_1);
                        float3 _e284 = rgb;
                        rgb = (_e284 + (((i.tCol * dotS_1) * 0.62) + ((_e30 * coreS_1) * 0.7)));
                    }
                }
            }
        } else {
            if ((ev == EV_SCAVENGE)) {
                float _e305 = view.pointGain;
                float3 huskAmber = (float3(0.84, 0.6, 0.34) * _e305);
                float _e313 = view.pointGain;
                float3 huskWhite = (float3(1.0, 0.9, 0.72) * _e313);
                uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
                bool loop_init_2 = true;
                while(true) {
                    if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
                    loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
                    if (!loop_init_2) {
                        uint _e419 = k_2;
                        k_2 = (_e419 + 1u);
                    }
                    loop_init_2 = false;
                    uint _e317 = k_2;
                    if ((_e317 < 7u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e320 = k_2;
                        const float _e326 = renderHash(((baseS + (_e320 * 83u)) + 31u));
                        uint _e327 = k_2;
                        const float _e333 = renderHash(((baseS + (_e327 * 193u)) + 67u));
                        uint _e334 = k_2;
                        const float _e340 = renderHash(((baseS + (_e334 * 311u)) + 13u));
                        float delay = (_e326 * 0.28);
                        float mt = clamp(((u - delay) / 0.65), 0.0, 1.0);
                        if (!((mt <= 0.0))) {
                            local_1 = (mt >= 1.0);
                        } else {
                            local_1 = true;
                        }
                        bool _e357 = local_1;
                        if (_e357) {
                            continue;
                        }
                        float ease = ((mt * mt) * (3.0 - (2.0 * mt)));
                        float2 at_2 = float2(lerp((-(tR) * 0.15), (tR * 0.65), ease), ((((_e333 - 0.5) * tR) * 0.72) * (1.0 - (0.65 * ease))));
                        float r_2 = clamp((pxW * (1.05 + (0.85 * _e340))), (tR * 0.014), (tR * 0.04));
                        float d_2 = length((p - at_2));
                        float env_2 = sin((mt * 3.1415927));
                        float dotS_2 = (smoothstep((r_2 + aaW), (r_2 * 0.2), d_2) * env_2);
                        float coreS_2 = (smoothstep(((r_2 * 0.55) + (aaW * 0.5)), 0.0, d_2) * env_2);
                        float3 _e409 = rgb;
                        rgb = (_e409 + (((huskAmber * dotS_2) * 0.78) + ((huskWhite * coreS_2) * 0.72)));
                    }
                }
            } else {
                if ((ev == EV_SPARK)) {
                    float _e429 = view.pointGain;
                    float3 lipCol = lerp(_e30, (float3(0.84, 0.96, 1.0) * _e429), 0.45);
                    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
                    bool loop_init_3 = true;
                    while(true) {
                        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                        if (!loop_init_3) {
                            uint _e507 = k_3;
                            k_3 = (_e507 + 1u);
                        }
                        loop_init_3 = false;
                        uint _e435 = k_3;
                        if ((_e435 < 9u)) {
                        } else {
                            break;
                        }
                        {
                            uint _e438 = k_3;
                            const float _e444 = renderHash(((baseS + (_e438 * 67u)) + 17u));
                            uint _e445 = k_3;
                            const float _e451 = renderHash(((baseS + (_e445 * 151u)) + 29u));
                            uint _e452 = k_3;
                            float ang_2 = ((float(_e452) + _e444) * 0.6981317);
                            float ease_1 = (1.0 - ((1.0 - u) * (1.0 - u)));
                            float reach_2 = (tR * lerp((1.05 + (0.35 * _e451)), 0.18, ease_1));
                            float2 at_3 = (float2(cos((ang_2 + (u * 0.8))), sin((ang_2 + (u * 0.8)))) * reach_2);
                            float r_3 = clamp((pxW * (1.1 + (0.8 * _e451))), (tR * 0.014), (tR * 0.04));
                            float d_3 = length((p - at_3));
                            float env_3 = sin((u * 3.1415927));
                            float3 _e496 = rgb;
                            rgb = (_e496 + (((lipCol * smoothstep((r_3 + aaW), (r_3 * 0.2), d_3)) * env_3) * 0.88));
                        }
                    }
                }
            }
        }
    }
    float3 _e509 = rgb;
    rgb = (_e509 * lod);
    float3 _e511 = rgb;
    float4 out_ = float4(_e511, 0.0);
    const EvPO evpo = ConstructEvPO(out_, out_);
    return evpo;
}
