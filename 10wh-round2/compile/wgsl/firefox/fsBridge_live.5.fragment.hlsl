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

struct BO {
    float4 pos : SV_Position;
    float3 col : LOC0;
    float side : LOC1;
    float cover : LOC2;
    float2 across : LOC3;
    float2 along : LOC4;
    nointerpolation uint kind : LOC5;
    float4 aux : LOC6;
    nointerpolation float3 flow : LOC7;
};

static const float2 TO_LIGHT = float2(-0.633, -0.774);
static const uint BOND_THREAD = 2u;
static const uint BOND_PAD = 3u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_NET = 6u;

cbuffer view : register(b0) { View view; }

struct FragmentInput_fsBridge {
    float3 col_2 : LOC0;
    float side : LOC1;
    float cover_2 : LOC2;
    float2 across_2 : LOC3;
    float2 along : LOC4;
    nointerpolation uint kind : LOC5;
    float4 aux : LOC6;
    nointerpolation float3 flow : LOC7;
    float4 pos : SV_Position;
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

float bondLOD(float radius)
{
    uint _e6 = view.detail;
    return (smoothstep(6.0, 30.0, radius) * float(_e6));
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float cellGrain(float2 v_1, uint id_1)
{
    int2 c_1 = naga_f2i32(floor(v_1));
    float2 t_1 = frac(v_1);
    float2 w_1 = ((t_1 * t_1) * ((3.0).xx - (2.0 * t_1)));
    uint x_3 = (asuint(c_1.x) * 1597334677u);
    uint y = (asuint(c_1.y) * 3812015801u);
    const float _e22 = renderHash(((x_3 ^ y) ^ id_1));
    const float _e27 = renderHash((((x_3 + 1597334677u) ^ y) ^ id_1));
    float a_1 = lerp(_e22, _e27, w_1.x);
    const float _e34 = renderHash(((x_3 ^ (y + 3812015801u)) ^ id_1));
    const float _e41 = renderHash((((x_3 + 1597334677u) ^ (y + 3812015801u)) ^ id_1));
    float b = lerp(_e34, _e41, w_1.x);
    return ((lerp(a_1, b, w_1.y) * 2.0) - 1.0);
}

float3 bridgeTint(float3 col)
{
    return lerp((dot(col, float3(0.2126, 0.7152, 0.0722))).xxx, col, 0.6);
}

float2 bridgeNeck(float z)
{
    float k_1 = floor((z * 0.5));
    return float2((z - (2.0 * k_1)), (k_1 / 1023.0));
}

float bridgeHalfWidth(float ends, float neck, float lenPx)
{
    return ((neck > 0.0) ? (max(1.0, ((0.32 * ends) + 1.0)) + (0.03 * lenPx)) : 1.0);
}

float cupHalf(float sm, float sB, float rD)
{
    float x_4 = clamp(((sm - sB) / rD), 0.0, 1.0);
    return ((0.8 * rD) * pow((x_4 * (2.0 - x_4)), 0.75));
}

float cupSlope(float sm_1, float sB_1, float rD_1)
{
    float x_5 = clamp(((sm_1 - sB_1) / rD_1), 0.0, 1.0);
    return ((1.2 * (1.0 - x_5)) * pow(max((x_5 * (2.0 - x_5)), 0.0001), -0.25));
}

float2 strandCapsule(float x_1, float len, float across, float r)
{
    float rr = min(r, (0.5 * max(len, 0.0)));
    return float2(length(float2(across, (x_1 - clamp(x_1, rr, (len - rr))))), rr);
}

float2 strandShape(float x_2, float len_1, float across_1, float r_1)
{
    float u = clamp((x_2 / max(len_1, 0.001)), 0.0, 1.0);
    float k_2 = (x_2 / max(r_1, 0.5));
    float rw = ((r_1 * lerp(1.12, 0.82, u)) * ((1.0 + (0.09 * sin(((0.7 * k_2) + 0.4)))) + (0.05 * sin(((1.9 * k_2) + 2.1)))));
    const float2 _e35 = strandCapsule(x_2, len_1, across_1, rw);
    float soft = max(0.5, (0.3 * _e35.y));
    return float2((1.0 - smoothstep((_e35.y - soft), (_e35.y + 0.5), _e35.x)), (_e35.x / max(_e35.y, 0.001)));
}

float netFoot(float d, float ends_1)
{
    return ((0.16 * ends_1) * exp((-(max((d - (0.15 * ends_1)), 0.0)) / ((0.13 * ends_1) + 0.5))));
}

float netEmerge(float d_1, float ends_2)
{
    return smoothstep(0.0, ((0.15 * ends_2) + 0.5), d_1);
}

float netWave(float t, float h)
{
    float _e17 = view.anim;
    float _e34 = view.anim;
    return (sin((3.1415927 * t)) * ((0.65 * sin(((((6.2831855 * t) * (1.0 + (1.5 * h))) + (h * 30.0)) + (_e17 * 0.3)))) + (0.35 * sin(((((6.2831855 * t) * (2.3 + h)) + (h * 11.0)) - (_e34 * 0.21))))));
}

float4 bondFragThread(BO i_1)
{
    float dot_ = 0.0;

    float x_6 = abs(i_1.aux.x);
    float w_2 = i_1.aux.w;
    float line_ = max(0.0, (min((x_6 + 0.5), (0.5 * w_2)) - max((x_6 - 0.5), (-0.5 * w_2))));
    float r_2 = i_1.aux.z;
    if ((r_2 > 0.05)) {
        float d_2 = (min(i_1.along.x, (1.0 - i_1.along.x)) * i_1.aux.y);
        dot_ = (exp((-(((d_2 * d_2) + (x_6 * x_6))) / (r_2 * r_2))) * 0.9);
    }
    float _e45 = dot_;
    return float4((i_1.col * (line_ + _e45)), 0.0);
}

float4 bondFragPad(BO i_2)
{
    float blob = i_2.aux.w;
    float y_1 = abs(i_2.aux.y);
    float len_2 = i_2.aux.z;
    float rj = (blob + (0.5 * len_2));
    float knot = ((1.0 - smoothstep(blob, (3.0 * blob), len_2)) * step(0.01, blob));
    float gel = (knot * (1.0 - smoothstep((0.2 * rj), (rj + 0.5), length(float2((i_2.aux.x - (0.5 * len_2)), y_1)))));
    float strand = (1.0 - smoothstep(0.0, 1.0, y_1));
    float _e41 = view.pointGain;
    float _e47 = view.lineGain;
    float light = (((0.3 * _e41) * gel) + (((0.08 * _e47) * strand) * (1.0 - gel)));
    float _e61 = view.pointSize;
    const float _e62 = bondLOD(_e61);
    return float4((i_2.col * light), ((0.5 * gel) * _e62));
}

float hyphaAcross(float a)
{
    const float _e5 = sqr(((a - 0.7) / 0.25));
    return (((0.72 + (0.22 * exp(-(_e5)))) * (1.0 - smoothstep(0.5, 1.0, a))) * 1.25);
}

float4 bondFragCup(BO i_3)
{
    float col_1 = (float)0;
    float cover = (float)0;

    float across_3 = abs(i_3.aux.x);
    float sm_2 = i_3.aux.y;
    float sB_2 = i_3.aux.z;
    float rD_2 = max(i_3.aux.w, 0.001);
    float stem = max(0.5, (0.09 * rD_2));
    const float2 _e16 = strandShape(sm_2, sB_2, across_3, stem);
    float stemCover = ((sB_2 > 0.0) ? _e16.x : 0.0);
    const float _e23 = hyphaAcross(_e16.y);
    col_1 = (stemCover * lerp(1.0, _e23, smoothstep(1.5, 4.0, stem)));
    cover = stemCover;
    if ((i_3.aux.w > 0.0)) {
        float th = max(0.6, (0.02 * rD_2));
        const float _e40 = cupSlope(sm_2, sB_2, rD_2);
        float slope_1 = min(_e40, 40.0);
        const float _e43 = cupHalf(sm_2, sB_2, rD_2);
        float d_3 = ((sm_2 < sB_2) ? length(float2(across_3, (sB_2 - sm_2))) : (abs((across_3 - _e43)) * rsqrt((1.0 + (slope_1 * slope_1)))));
        float rim = (1.0 - smoothstep((th - 0.5), (th + 0.5), d_3));
        float _e63 = col_1;
        float _e68 = view.pointGain;
        float _e72 = view.pointGain;
        col_1 = max(_e63, (((rim * 0.06) * _e68) / max((0.07 * _e72), 0.0001)));
        float _e79 = cover;
        cover = max(_e79, rim);
    }
    float _e82 = col_1;
    float _e85 = cover;
    return float4((i_3.col * _e82), (i_3.cover * _e85));
}

float4 bondFragHypha(BO i_4)
{
    if ((i_4.aux.z >= 0.0)) {
        const float4 _e5 = bondFragCup(i_4);
        return _e5;
    }
    float hw = i_4.aux.x;
    float len_3 = i_4.aux.w;
    float x_7 = (((i_4.aux.z < -1.5) ? (1.0 - i_4.along.x) : i_4.along.x) * len_3);
    const float2 _e29 = strandShape(x_7, len_3, (abs(i_4.side) * ((hw * 1.35) + 0.5)), hw);
    const float _e31 = hyphaAcross(_e29.y);
    float light_1 = lerp(1.0, _e31, i_4.aux.y);
    return float4(((i_4.col * light_1) * _e29.x), (i_4.cover * _e29.x));
}

float4 bondFragStalk(BO i_5)
{
    float wave = (float)0;
    float slope = (float)0;

    float hw_1 = i_5.aux.x;
    float kink = i_5.aux.y;
    float fold = abs(i_5.aux.w);
    float x_8 = (i_5.along.x * i_5.aux.z);
    wave = sin((6.2831855 * x_8));
    slope = (6.2831855 * cos((6.2831855 * x_8)));
    if ((i_5.aux.w > 0.0)) {
        float f = frac((x_8 + 0.25));
        wave = (1.0 - (4.0 * abs((f - 0.5))));
        slope = ((f > 0.5) ? -4.0 : 4.0);
    }
    float pin = (smoothstep(0.0, 0.18, i_5.along.x) * smoothstep(1.0, 0.82, i_5.along.x));
    float _e54 = wave;
    float off = ((kink * pin) * _e54);
    float _e64 = slope;
    const float _e67 = sqr((((kink * pin) * _e64) / fold));
    float dist = (abs(((i_5.side * ((hw_1 + kink) + 1.0)) - off)) / sqrt((1.0 + _e67)));
    float cover_3 = (1.0 - smoothstep((hw_1 - 0.5), (hw_1 + 0.5), dist));
    float a_2 = (dist / hw_1);
    const float _e82 = sqr((a_2 / 0.3));
    const float _e95 = sqr(((a_2 - 0.8) / 0.16));
    float sheath = ((0.3 * (1.0 - (0.8 * exp(-(_e82))))) + exp(-(_e95)));
    float light_2 = lerp(1.0, sheath, smoothstep(1.5, 4.0, hw_1));
    return float4(((i_5.col * light_2) * cover_3), (i_5.cover * cover_3));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float4 bondFragNet(BO i_6)
{
    float beads = 0.0;
    uint k = 0u;

    float x_9 = abs(i_6.aux.x);
    float w_3 = i_6.aux.w;
    float ends_3 = (floor(i_6.aux.z) / 8.0);
    float h_1 = frac(i_6.aux.z);
    float d_4 = (min(i_6.along.x, (1.0 - i_6.along.x)) * i_6.aux.y);
    const float _e24 = netFoot(d_4, ends_3);
    float hw_2 = ((0.5 * w_3) + _e24);
    float cov = max(0.0, (min((x_9 + 0.5), hw_2) - max((x_9 - 0.5), -(hw_2))));
    float sheet = lerp(1.0, (0.45 + (0.55 * smoothstep((hw_2 - 1.5), (hw_2 - 0.3), x_9))), smoothstep(1.0, 3.0, _e24));
    float _e54 = view.ppu;
    float grain = max((_e54 * 0.0011), 0.5);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e162 = k;
            k = (_e162 + 1u);
        }
        loop_init = false;
        uint _e63 = k;
        if ((_e63 < 4u)) {
        } else {
            break;
        }
        {
            uint _e69 = k;
            const float _e73 = renderHash((naga_f2u32((h_1 * 8388608.0)) ^ (_e69 * 2246822507u)));
            uint _e74 = k;
            float way = (((_e74 & 1u) == 0u) ? 1.0 : -1.0);
            float _e84 = view.anim;
            float beat = ((_e84 * (0.35 + (0.4 * _e73))) + (_e73 * 7.0));
            float moved = (((floor(beat) + smoothstep(0.0, 0.45, frac(beat))) * 0.02) * way);
            float u_1 = ((i_6.along.y - moved) / 0.0065);
            float cell = floor(u_1);
            const float _e116 = renderHash(((asuint(naga_f2i32(cell)) * 668265261u) ^ naga_f2u32((_e73 * 16777216.0))));
            if ((_e116 < 0.4)) {
                float _e134 = view.ppu;
                float at = (((((u_1 - cell) - 0.5) - (0.9 * (frac((_e116 * 97.0)) - 0.5))) * 0.0065) * _e134);
                float r_3 = (grain * (0.45 + (0.85 * frac((_e116 * 57.0)))));
                float _e144 = beads;
                beads = (_e144 + ((0.3 + (0.7 * frac((_e116 * 31.0)))) * exp((-(((at * at) + (x_9 * x_9))) / (r_3 * r_3)))));
            }
        }
    }
    float _e164 = beads;
    float _e167 = view.ppu;
    beads = (_e164 * lerp(0.3, 1.0, smoothstep(700.0, 1500.0, _e167)));
    const float _e175 = netEmerge(d_4, ends_3);
    float _e178 = beads;
    float _e183 = beads;
    return float4((i_6.col * (((cov * sheet) + _e178) * _e175)), ((i_6.cover * max(cov, (_e183 * 0.5))) * _e175));
}

float4 bondFragBridge(BO i_7)
{
    float3 c = (float3)0;
    float cover_1 = 0.0;

    float lenPx_1 = i_7.aux.x;
    float ends_4 = i_7.aux.y;
    const float2 _e7 = bridgeNeck(i_7.aux.z);
    float neck_1 = _e7.x;
    float h_2 = _e7.y;
    float _e12 = view.pointSize;
    const float _e13 = bondLOD(_e12);
    float x_10 = (i_7.along.x * lenPx_1);
    const float _e18 = bridgeHalfWidth(ends_4, neck_1, lenPx_1);
    const float _e24 = netWave(i_7.along.x, h_2);
    float ys = ((i_7.side * _e18) - ((neck_1 > 0.0) ? ((0.03 * lenPx_1) * _e24) : 0.0));
    float y_2 = abs(ys);
    float d_5 = (min(x_10, (lenPx_1 - x_10)) - (0.7 * ends_4));
    float strand_1 = ((i_7.aux.w * (1.0 - smoothstep(0.0, 1.0, y_2))) * lerp(1.0, smoothstep((-0.15 * ends_4), (0.1 * ends_4), d_5), _e13));
    const float3 _e54 = bridgeTint(i_7.col);
    c = (_e54 * strand_1);
    if ((neck_1 > 0.0)) {
        float pinch = max(0.5, (0.022 * ends_4));
        float flare = lerp(pinch, (0.2 * ends_4), neck_1);
        float way_1 = float(sign(ys));
        float _e82 = view.anim;
        float _e104 = view.anim;
        float flow_1 = ((1.0 + (0.25 * sin(((((x_10 / max((0.22 * ends_4), 1.0)) + (h_2 * 40.0)) + (way_1 * 1.9)) - (_e82 * 0.35))))) + (0.1 * sin(((((x_10 / max((0.08 * ends_4), 1.0)) + (h_2 * 13.0)) - (way_1 * 0.7)) + (_e104 * 0.2)))));
        float w_4 = (((pinch + ((flare - pinch) * exp((-(max(d_5, 0.0)) / (0.2 * ends_4))))) * (1.0 + ((0.3 * ((frac((h_2 * 7.3)) * 2.0) - 1.0)) * way_1))) * flow_1);
        float soft_1 = max(0.5, (0.25 * w_4));
        float inside = (((1.0 - smoothstep((w_4 - soft_1), (w_4 + 0.5), y_2)) * smoothstep((-0.4 * ends_4), (-0.1 * ends_4), d_5)) * neck_1);
        float rim_1 = smoothstep((w_4 - (2.0 * soft_1)), (w_4 - 0.3), y_2);
        const float _e167 = sqr(max(dot((i_7.across * float(sign(i_7.side))), TO_LIGHT), 0.0));
        float lit_ = (0.35 + (0.65 * _e167));
        float _e174 = view.anim;
        const float _e191 = cellGrain(float2(((x_10 - ((_e174 * 0.4) * ends_4)) / max((0.12 * ends_4), 1.0)), (y_2 / max((0.12 * ends_4), 1.0))), 7u);
        float stream = (1.0 + (0.5 * _e191));
        float3 _e196 = c;
        const float3 _e198 = bridgeTint(i_7.col);
        float _e213 = view.pointGain;
        c = (_e196 + (((_e198 * ((0.32 * rim_1) * lit_)) + (i_7.col * ((0.045 * stream) * (1.0 - rim_1)))) * (_e213 * inside)));
        cover_1 = ((0.22 * inside) * _e13);
    }
    float3 _e220 = c;
    float _e221 = cover_1;
    return float4(_e220, _e221);
}

float4 fsBridge(FragmentInput_fsBridge fragmentinput_fsbridge) : SV_Target0
{
    BO i = { float4(fragmentinput_fsbridge.pos.xyz, 1.0 / fragmentinput_fsbridge.pos.w), fragmentinput_fsbridge.col_2, fragmentinput_fsbridge.side, fragmentinput_fsbridge.cover_2, fragmentinput_fsbridge.across_2, fragmentinput_fsbridge.along, fragmentinput_fsbridge.kind, fragmentinput_fsbridge.aux, fragmentinput_fsbridge.flow };
    float4 bc = (float4)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;

    switch(i.kind) {
        case 2u: {
            const float4 _e3 = bondFragThread(i);
            bc = _e3;
            break;
        }
        case 3u: {
            const float4 _e4 = bondFragPad(i);
            bc = _e4;
            break;
        }
        case 4u: {
            const float4 _e5 = bondFragHypha(i);
            bc = _e5;
            break;
        }
        case 5u: {
            const float4 _e6 = bondFragStalk(i);
            bc = _e6;
            break;
        }
        case 6u: {
            const float4 _e7 = bondFragNet(i);
            bc = _e7;
            break;
        }
        default: {
            const float4 _e8 = bondFragBridge(i);
            bc = _e8;
            break;
        }
    }
    float _e10 = bc.x;
    float _e12 = bc.y;
    float _e15 = bc.z;
    float vis = max(max(_e10, _e12), _e15);
    if ((vis > 0.002)) {
        float _e23 = view.interiorFrom;
        local = (_e23 < 100000000.0);
    } else {
        local = false;
    }
    bool _e27 = local;
    if (_e27) {
        local_1 = (i.kind != BOND_PAD);
    } else {
        local_1 = false;
    }
    bool _e34 = local_1;
    if (_e34) {
        float alongT = clamp(i.along.x, 0.0, 1.0);
        float endF = (smoothstep(0.0, 0.08, alongT) * smoothstep(1.0, 0.92, alongT));
        float fl = i.flow.x;
        float absF = abs(fl);
        float dirF = ((fl >= 0.0) ? 1.0 : -1.0);
        float spd = (0.45 + (2.5 * absF));
        float wA = i.along.y;
        float _e66 = view.anim;
        float ph1_ = (((wA * 23.0) - ((dirF * spd) * _e66)) + (i.flow.z * 6.2831855));
        float _e81 = view.anim;
        float ph2_ = (((wA * 37.3) - ((dirF * (spd * 1.18)) * _e81)) + (i.flow.z * 19.3));
        float _e96 = view.anim;
        float ph3_ = (((wA * 61.7) - ((dirF * (spd * 0.87)) * _e96)) + (i.flow.z * 41.1));
        float s1_ = sin(ph1_);
        float c1_ = cos(ph1_);
        float s2_ = sin(ph2_);
        float c2_ = cos(ph2_);
        float s3_ = sin(ph3_);
        float ma0_ = ((((max((c1_ - 0.14), 0.0) * 1.1627907) * max((s2_ + 0.08), 0.0)) * 0.9259259) * (0.35 + ((0.65 * max((s3_ + 0.2), 0.0)) * 0.8333333)));
        float mb0_ = ((((max((-(s1_) - 0.16), 0.0) * 1.1904762) * max((c2_ - 0.06), 0.0)) * 1.0638298) * (0.3 + ((0.7 * max((-(s3_) + 0.24), 0.0)) * 0.8064516)));
        float flowAct = (((0.24 + (0.76 * min((absF * 1.45), 1.0))) * (0.35 + (0.65 * i.flow.y))) * endF);
        float4 _e175 = bc;
        float _e208 = bc.w;
        bc = float4((_e175.xyz * (((0.9 + (0.1 * (0.5 + (0.5 * c1_))))).xxx + (flowAct * ((((1.15 * ma0_) * sqrt(ma0_)) * float3(1.0, 0.95, 0.84)) + (((0.85 * mb0_) * mb0_) * float3(0.84, 0.96, 1.04)))))), _e208);
    }
    float4 _e210 = bc;
    return _e210;
}
