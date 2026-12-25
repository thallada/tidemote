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

struct JF {
    float4 pos : SV_Position;
    float2 off : LOC0;
    nointerpolation float4 tri : LOC1;
    nointerpolation float fade : LOC2;
    nointerpolation float hole : LOC3;
    nointerpolation float amp : LOC4;
    nointerpolation float2 fx : LOC5;
    nointerpolation float2 disp : LOC6;
};

struct JFOut {
    float4 field : SV_Target0;
    float4 fx : SV_Target1;
    float4 mat : SV_Target2;
};

static const uint JELLY_TILE = 8u;
static const bool JELLY_FX = false;

cbuffer view : register(b0) { View view; }
RWByteAddressBuffer jellyTiles : register(u31);

struct FragmentInput_fsJellyField {
    float2 off : LOC0;
    nointerpolation float4 tri : LOC1;
    nointerpolation float fade : LOC2;
    nointerpolation float hole : LOC3;
    nointerpolation float amp : LOC4;
    nointerpolation float2 fx : LOC5;
    nointerpolation float2 disp : LOC6;
    float4 pos : SV_Position;
};

float2 jellyNearest(float2 x, float2 u, float2 v)
{
    float2 e_1 = (v - u);
    return (u + (e_1 * clamp((dot((x - u), e_1) / max(dot(e_1, e_1), 1e-12)), 0.0, 1.0)));
}

uint2 naga_div(uint2 lhs, uint2 rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

JFOut ConstructJFOut(float4 arg0, float4 arg1, float4 arg2) {
    JFOut ret = (JFOut)0;
    ret.field = arg0;
    ret.fx = arg1;
    ret.mat = arg2;
    return ret;
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

JFOut fsJellyField(FragmentInput_fsJellyField fragmentinput_fsjellyfield)
{
    JF i = { float4(fragmentinput_fsjellyfield.pos.xyz, 1.0 / fragmentinput_fsjellyfield.pos.w), fragmentinput_fsjellyfield.off, fragmentinput_fsjellyfield.tri, fragmentinput_fsjellyfield.fade, fragmentinput_fsjellyfield.hole, fragmentinput_fsjellyfield.amp, fragmentinput_fsjellyfield.fx, fragmentinput_fsjellyfield.disp };
    float2 e = (float2)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;

    float2 x_1 = i.off;
    if (JELLY_FX) {
        float kf = (1.0 - (dot(x_1, x_1) / (i.hole * i.hole)));
        if ((kf <= 0.0)) {
            discard;
        }
        uint2 tile = naga_div(naga_f2u32(i.pos.xy), (8u).xx);
        uint _e22 = view.jellyCols;
        uint _e29 = view.jellyStamp;
        jellyTiles.Store(((tile.y * _e22) + tile.x)*4, asuint(_e29));
        const JFOut jfout = ConstructJFOut((0.0).xxxx, float4((((kf * kf) * i.fx.x) * i.fade), 0.0, 0.0, 0.0), (0.0).xxxx);
        return jfout;
    }
    if ((i.hole > 0.0)) {
        float kh = (1.0 - (dot(x_1, x_1) / (i.hole * i.hole)));
        if ((kh <= 0.0)) {
            discard;
        }
        const JFOut jfout_1 = ConstructJFOut((float4((kh * kh), (x_1 * ((-4.0 * kh) / (i.hole * i.hole))), ((kh * kh) * i.fade)) * (-2.0 * max(i.amp, 1.0))), (0.0).xxxx, (0.0).xxxx);
        return jfout_1;
    }
    float2 a = i.tri.xy;
    float2 b = i.tri.zw;
    const float2 _e86 = jellyNearest(x_1, (0.0).xx, a);
    const float2 _e87 = jellyNearest(x_1, a, b);
    const float2 _e90 = jellyNearest(x_1, b, (0.0).xx);
    e = (x_1 - _e86);
    float2 _e96 = e;
    float2 _e97 = e;
    if ((dot((x_1 - _e87), (x_1 - _e87)) < dot(_e96, _e97))) {
        e = (x_1 - _e87);
    }
    float2 _e104 = e;
    float2 _e105 = e;
    if ((dot((x_1 - _e90), (x_1 - _e90)) < dot(_e104, _e105))) {
        e = (x_1 - _e90);
    }
    float s0_ = ((a.x * x_1.y) - (a.y * x_1.x));
    float s1_ = (((b.x - a.x) * (x_1.y - a.y)) - ((b.y - a.y) * (x_1.x - a.x)));
    float s2_ = ((-(b.x) * (x_1.y - b.y)) + (b.y * (x_1.x - b.x)));
    if ((s0_ > 0.0)) {
        local = (s1_ > 0.0);
    } else {
        local = false;
    }
    bool _e150 = local;
    if (_e150) {
        local_1 = (s2_ > 0.0);
    } else {
        local_1 = false;
    }
    bool _e156 = local_1;
    if (!(_e156)) {
        if ((s0_ < 0.0)) {
            local_3 = (s1_ < 0.0);
        } else {
            local_3 = false;
        }
        bool _e167 = local_3;
        if (_e167) {
            local_4 = (s2_ < 0.0);
        } else {
            local_4 = false;
        }
        bool _e173 = local_4;
        local_2 = _e173;
    } else {
        local_2 = true;
    }
    bool _e175 = local_2;
    if (_e175) {
        e = (0.0).xx;
    }
    float r = -(i.hole);
    float2 _e180 = e;
    float2 _e181 = e;
    float k = (1.0 - (dot(_e180, _e181) / (r * r)));
    if ((k <= 0.0)) {
        discard;
    }
    uint2 tile_1 = naga_div(naga_f2u32(i.pos.xy), (8u).xx);
    uint _e199 = view.jellyCols;
    uint _e206 = view.jellyStamp;
    jellyTiles.Store(((tile_1.y * _e199) + tile_1.x)*4, asuint(_e206));
    float w = ((k * k) * i.amp);
    float2 _e211 = e;
    const JFOut jfout_2 = ConstructJFOut((float4((k * k), (_e211 * ((-4.0 * k) / (r * r))), ((k * k) * i.fade)) * i.amp), float4(0.0, ((w * i.fx.y) * i.fade), 0.0, 0.0), (float4(i.disp, 1.0, 0.0) * w));
    return jfout_2;
}
