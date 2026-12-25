struct Particle {
    float2 pos;
    float2 vel;
    uint kind;
    float energy;
    float age;
    uint id;
    uint col;
    uint info;
};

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

struct SO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    nointerpolation float2 seed : LOC2;
    nointerpolation uint flags : LOC3;
    nointerpolation float px : LOC4;
    nointerpolation float fuel : LOC5;
};

struct PolyForm {
    uint n;
    float r0_;
    float jit;
    float spread;
    float stretch;
};

static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint CALCIFIED = 14u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer stoneList : register(t7);
cbuffer stoneBand : register(b17) { float4 stoneBand; }

struct VertexOutput_vsStone {
    float2 uv : LOC0;
    nointerpolation float3 col_2 : LOC1;
    nointerpolation float2 seed_2 : LOC2;
    nointerpolation uint flags : LOC3;
    nointerpolation float px_1 : LOC4;
    nointerpolation float fuel : LOC5;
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

bool kindOn(uint k)
{
    uint _e5 = asuint(focus.Load((k >> 5u)*4));
    return (((_e5 >> (k & 31u)) & 1u) == 1u);
}

bool focusMatter(Particle p)
{
    bool local_5 = (bool)0;

    uint _e3 = view.focusOn;
    if (!((_e3 == 0u))) {
        const bool _e10 = kindOn(p.kind);
        local_5 = _e10;
    } else {
        local_5 = true;
    }
    bool _e12 = local_5;
    return _e12;
}

float2 wrapd(float2 d)
{
    float2 _e3 = view.world;
    float2 _e6 = view.world;
    return (d - (_e3 * round((d / _e6))));
}

float4 toClip(float2 px)
{
    float _e5 = view.res.x;
    float _e14 = view.res.y;
    return float4((px.x / (_e5 * 0.5)), (-(px.y) / (_e14 * 0.5)), 0.0, 1.0);
}

float2 grainSeed(uint id_1)
{
    const uint _e1 = pcgHash(id_1);
    const uint _e5 = pcgHash(id_1);
    return (float2(float((_e1 & 65535u)), float((_e5 >> 16u))) / (65536.0).xx);
}

uint grainKind(uint id_2, bool reef, bool framboid)
{
    if (framboid) {
        return 0u;
    }
    const float _e6 = renderHash((id_2 ^ 2654435769u));
    return (reef ? ((_e6 < 0.3) ? 4u : ((_e6 < 0.55) ? 6u : ((_e6 < 0.75) ? 3u : ((_e6 < 0.88) ? 5u : 7u)))) : ((_e6 < 0.35) ? 0u : ((_e6 < 0.55) ? 1u : ((_e6 < 0.67) ? 2u : ((_e6 < 0.82) ? 3u : ((_e6 < 0.88) ? 4u : ((_e6 < 0.93) ? 5u : ((_e6 < 0.97) ? 6u : 7u))))))));
}

float3 grainColor(uint id_3, bool reef_1, bool framboid_1, float3 tint)
{
    float3 base = (float3)0;
    float3 mc = (0.0).xxx;
    float3 col_1 = (float3)0;

    base = tint;
    if (!(framboid_1)) {
        const float _e8 = renderHash((id_3 ^ 2246822507u));
        const uint _e12 = grainKind(id_3, reef_1, framboid_1);
        switch(_e12) {
            case 0u: {
                mc = ((_e8 > 0.9) ? float3(0.82, 0.62, 0.64) : ((_e8 > 0.6) ? float3(0.56, 0.48, 0.41) : float3(0.74, 0.75, 0.73)));
                break;
            }
            case 1u: {
                mc = ((_e8 > 0.6) ? float3(0.95, 0.85, 0.64) : float3(0.95, 0.55, 0.42));
                break;
            }
            case 2u: {
                mc = ((_e8 > 0.85) ? float3(0.28, 0.15, 0.12) : ((_e8 > 0.5) ? float3(0.18, 0.26, 0.15) : float3(0.16, 0.18, 0.17)));
                break;
            }
            case 3u: {
                mc = ((_e8 > 0.85) ? float3(0.9, 0.56, 0.32) : ((_e8 > 0.55) ? float3(0.76, 0.75, 0.72) : float3(0.92, 0.78, 0.55)));
                break;
            }
            case 4u: {
                mc = ((_e8 > 0.7) ? float3(1.0, 0.8, 0.74) : float3(1.0, 0.95, 0.85));
                break;
            }
            case 5u: {
                mc = ((_e8 > 0.6) ? float3(0.9, 0.85, 0.55) : float3(0.74, 0.9, 0.84));
                break;
            }
            case 6u: {
                mc = ((_e8 > 0.6) ? float3(0.9, 0.7, 0.54) : float3(0.98, 0.9, 0.78));
                break;
            }
            case 7u: {
                mc = float3(0.84, 0.87, 0.87);
                break;
            }
            default: {
                break;
            }
        }
        float3 _e115 = mc;
        float3 _e116 = base;
        base = lerp(_e115, _e116, (reef_1 ? 0.3 : 0.0));
    }
    float3 _e121 = base;
    float _e124 = view.matterGain;
    col_1 = ((_e121 * _e124) * 1.1);
    if (!(framboid_1)) {
        float3 _e130 = col_1;
        float3 _e137 = col_1;
        col_1 = max(lerp((dot(_e130, float3(0.3, 0.5, 0.2))).xxx, _e137, 1.5), (0.0).xxx);
    }
    const float2 _e143 = grainSeed(id_3);
    float sx = _e143.x;
    float3 _e145 = col_1;
    return (_e145 * (!(framboid_1) ? (0.85 + (0.3 * sx)) : (0.75 + (0.5 * sx))));
}

float grainRadius(uint id_4, bool framboid_2)
{
    const float _e4 = renderHash((id_4 + 77u));
    return (0.2 * (framboid_2 ? 0.5 : (0.8 + (0.4 * _e4))));
}

float cobbleZ(float2 seed)
{
    return (((0.45 + (0.55 * seed.x)) * (0.62 + (0.18 * seed.y))) * 0.95);
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float grainHash(float2 seed_1, float k_1)
{
    uint2 s_1 = naga_f2u32(((seed_1 * 65536.0) + (0.5).xx));
    const uint _e18 = pcgHash((naga_f2u32((k_1 + 0.5)) * 2654435769u));
    const float _e20 = renderHash(((s_1.x | (s_1.y << 16u)) ^ _e18));
    return _e20;
}

PolyForm ConstructPolyForm(uint arg0, float arg1, float arg2, float arg3, float arg4) {
    PolyForm ret = (PolyForm)0;
    ret.n = arg0;
    ret.r0_ = arg1;
    ret.jit = arg2;
    ret.spread = arg3;
    ret.stretch = arg4;
    return ret;
}

PolyForm polyForm(uint ty, float2 H)
{
    PolyForm F = (PolyForm)0;

    const float _e4 = grainHash(H, 3.0);
    const float _e15 = grainHash(H, 1.0);
    F = ConstructPolyForm((6u + naga_f2u32((_e4 * 4.99))), (0.48 + (0.2 * H.y)), 0.8, 0.55, (1.0 + (0.5 * _e15)));
    if ((ty == 1u)) {
        const float _e29 = grainHash(H, 3.0);
        const float _e39 = grainHash(H, 1.0);
        F = ConstructPolyForm(((_e29 > 0.6) ? 5u : 4u), (0.42 + (0.14 * H.y)), 0.2, 0.35, (1.2 + (0.5 * _e39)));
    }
    if ((ty == 2u)) {
        const float _e56 = grainHash(H, 1.0);
        F = ConstructPolyForm(6u, (0.3 + (0.08 * H.y)), 0.25, 0.2, (1.8 + (0.6 * _e56)));
    }
    if ((ty == 6u)) {
        const float _e68 = grainHash(H, 3.0);
        float _e74 = F.r0_;
        const float _e76 = grainHash(H, 1.0);
        F = ConstructPolyForm((6u + naga_f2u32((_e68 * 2.99))), _e74, 0.7, 0.5, (1.1 + (0.4 * _e76)));
    }
    float _e86 = F.r0_;
    float _e88 = F.stretch;
    float _e90 = F.spread;
    F.r0_ = min(_e86, (0.86 / (_e88 * (1.0 + (0.5 * _e90)))));
    PolyForm _e99 = F;
    const PolyForm polyform = _e99;
    return polyform;
}

float2 grainReach(uint ty_1, float2 H_1, bool framboid_3)
{
    float2 e = (0.96).xx;

    if (!(framboid_3)) {
        switch(ty_1) {
            case 0u:
            case 1u:
            case 2u:
            case 6u: {
                const PolyForm _e7 = polyForm(ty_1, H_1);
                float c = ((_e7.r0_ * (1.0 + (0.5 * _e7.spread))) / cos(min((((0.5 * (1.0 + _e7.jit)) * 6.2831855) / float(_e7.n)), 1.2)));
                e = float2((c * _e7.stretch), c);
                break;
            }
            case 3u: {
                const float _e33 = grainHash(H_1, 1.0);
                e = ((float2((1.0 + (0.45 * _e33)), 1.0) * (0.55 + (0.15 * H_1.y))) * 1.15);
                break;
            }
            case 4u: {
                e = float2(0.84, 0.73);
                break;
            }
            case 5u: {
                const float _e57 = grainHash(H_1, 9.0);
                e = ((_e57 < 0.6) ? (0.67).xx : float2(0.75, 0.23));
                break;
            }
            default: {
                e = float2(0.88, 0.31);
                break;
            }
        }
    }
    float2 _e64 = e;
    return min(_e64, (1.35).xx);
}

Particle ConstructParticle(float2 arg0, float2 arg1, uint arg2, float arg3, float arg4, uint arg5, uint arg6, uint arg7) {
    Particle ret = (Particle)0;
    ret.pos = arg0;
    ret.vel = arg1;
    ret.kind = arg2;
    ret.energy = arg3;
    ret.age = arg4;
    ret.id = arg5;
    ret.col = arg6;
    ret.info = arg7;
    return ret;
}

VertexOutput_vsStone vsStone(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    SO o = (SO)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    float3 col = (float3)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    uint _e12 = asuint(stoneList.Load(ii*4));
    Particle p_1 = ConstructParticle(asfloat(parts.Load2(_e12*40+0)), asfloat(parts.Load2(_e12*40+8)), asuint(parts.Load(_e12*40+16)), asfloat(parts.Load(_e12*40+20)), asfloat(parts.Load(_e12*40+24)), asuint(parts.Load(_e12*40+28)), asuint(parts.Load(_e12*40+32)), asuint(parts.Load(_e12*40+36)));
    if ((p_1.kind != STONE)) {
        local = (p_1.kind != FRAMBOID);
    } else {
        local = false;
    }
    bool _e24 = local;
    if (_e24) {
        SO _e25 = o;
        const SO so = _e25;
        const VertexOutput_vsStone so_1 = { so.uv, so.col, so.seed, so.flags, so.px, so.fuel, so.pos };
        return so_1;
    }
    if ((p_1.kind == STONE)) {
        local_1 = ((p_1.info & 15u) == CALCIFIED);
    } else {
        local_1 = false;
    }
    bool _e37 = local_1;
    if (_e37) {
        local_2 = (p_1.age < 1.6);
    } else {
        local_2 = false;
    }
    bool _e44 = local_2;
    if (_e44) {
        SO _e45 = o;
        const SO so_2 = _e45;
        const VertexOutput_vsStone so_2_ = { so_2.uv, so_2.col, so_2.seed, so_2.flags, so_2.px, so_2.fuel, so_2.pos };
        return so_2_;
    }
    float2 _e49 = view.cam;
    const float2 _e51 = wrapd((p_1.pos - _e49));
    float _e54 = view.ppu;
    float2 d_1 = (_e51 * _e54);
    bool framboid_4 = (p_1.kind == FRAMBOID);
    const float _e60 = grainRadius(p_1.id, framboid_4);
    float _e63 = view.ppu;
    float r = max((_e60 * _e63), 1.5);
    float2 _e70 = view.res;
    if (any((abs(d_1) > ((_e70 * 0.5) + ((r * 1.35)).xx)))) {
        SO _e79 = o;
        const SO so_3 = _e79;
        const VertexOutput_vsStone so_3_ = { so_3.uv, so_3.col, so_3.seed, so_3.flags, so_3.px, so_3.fuel, so_3.pos };
        return so_3_;
    }
    const float2 _e82 = grainSeed(p_1.id);
    o.seed = _e82;
    float2 _e84 = o.seed;
    const float _e85 = cobbleZ(_e84);
    uint _e91 = view.selId;
    float z = ((p_1.id == _e91) ? 0.99 : (framboid_4 ? 0.97 : _e85));
    float _e97 = stoneBand.x;
    if (!((z < _e97))) {
        float _e104 = stoneBand.y;
        local_3 = (z >= _e104);
    } else {
        local_3 = true;
    }
    bool _e107 = local_3;
    if (_e107) {
        SO _e108 = o;
        const SO so_4 = _e108;
        const VertexOutput_vsStone so_4_ = { so_4.uv, so_4.col, so_4.seed, so_4.flags, so_4.px, so_4.fuel, so_4.pos };
        return so_4_;
    }
    if (((p_1.info & 15u) != 0u)) {
        local_4 = !(framboid_4);
    } else {
        local_4 = false;
    }
    bool reef_2 = local_4;
    const uint _e120 = grainKind(p_1.id, reef_2, framboid_4);
    uint _e122 = p_1.col;
    const float3 _e125 = grainColor(p_1.id, reef_2, framboid_4, (float4(_e122 & 0xFF, _e122 >> 8 & 0xFF, _e122 >> 16 & 0xFF, _e122 >> 24) / 255.0).xyz);
    col = _e125;
    const bool _e127 = focusMatter(p_1);
    if (!(_e127)) {
        float3 _e129 = col;
        float _e138 = view.mute;
        col = ((dot(_e129, float3(0.3, 0.5, 0.2))).xxx * _e138);
    }
    uint _e149 = view.selId;
    o.flags = ((((reef_2 ? 1u : 0u) | ((p_1.id == _e149) ? 2u : 0u)) | (framboid_4 ? 4u : 0u)) | (_e120 << 3u));
    o.fuel = (framboid_4 ? clamp((p_1.energy / 300.0), 0.0, 1.0) : 0.0);
    float2 corner = ((float2(float((vi & 1u)), float((vi >> 1u))) * 2.0) - (1.0).xx);
    float _e183 = o.seed.x;
    float _e189 = o.seed.x;
    float2 ax = float2(cos((_e183 * 6.2831855)), sin((_e189 * 6.2831855)));
    float2 _e195 = o.seed;
    const float2 _e196 = grainReach(_e120, _e195, framboid_4);
    float2 e_1 = ((_e196 + ((2.5 / r)).xx) * corner);
    o.uv = ((ax * e_1.x) + (float2(-(ax.y), ax.x) * e_1.y));
    float2 _e214 = o.uv;
    const float4 _e217 = toClip((d_1 + (_e214 * r)));
    o.pos = _e217;
    o.pos.z = z;
    float3 _e221 = col;
    o.col = _e221;
    o.px = r;
    SO _e223 = o;
    const SO so_5 = _e223;
    const VertexOutput_vsStone so_5_ = { so_5.uv, so_5.col, so_5.seed, so_5.flags, so_5.px, so_5.fuel, so_5.pos };
    return so_5_;
}
