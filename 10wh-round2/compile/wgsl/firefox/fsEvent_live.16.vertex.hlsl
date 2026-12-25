struct EventU {
    float2 world;
    float simT;
    float realT;
    uint noteBase;
    uint reset;
    uint p0_;
    uint p1_;
};

struct EventFx {
    uint ev;
    float startT;
    float dur;
    float tSize;
    float maxSize;
    float seed;
    uint tCol;
    uint pad;
    float2 pos;
    float2 apos;
};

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

static const uint EV_KILL = 1u;
static const uint EVFX_MAX = 256u;

cbuffer eu : register(b0) { EventU eu; }
cbuffer view : register(b6) { EvView view; }
ByteAddressBuffer evPoolR : register(t7);

struct VertexOutput_vsEvent {
    float2 local_3 : LOC0;
    nointerpolation float4 info : LOC1;
    nointerpolation float3 tCol : LOC2;
    nointerpolation uint evFlags : LOC3;
    float4 pos : SV_Position;
};

EventFx ConstructEventFx(uint arg0, float arg1, float arg2, float arg3, float arg4, float arg5, uint arg6, uint arg7, float2 arg8, float2 arg9) {
    EventFx ret = (EventFx)0;
    ret.ev = arg0;
    ret.startT = arg1;
    ret.dur = arg2;
    ret.tSize = arg3;
    ret.maxSize = arg4;
    ret.seed = arg5;
    ret.tCol = arg6;
    ret.pad = arg7;
    ret.pos = arg8;
    ret.apos = arg9;
    return ret;
}

VertexOutput_vsEvent vsEvent(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    EvVO o = (EvVO)0;
    bool local = (bool)0;
    float age = (float)0;
    bool local_1 = (bool)0;
    float2 dTA = (float2)0;
    bool local_2 = (bool)0;
    float2 dCam = (float2)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    if (!((ii >= EVFX_MAX))) {
        uint _e16 = view.detail;
        local = (_e16 == 0u);
    } else {
        local = true;
    }
    bool _e20 = local;
    if (_e20) {
        EvVO _e21 = o;
        const EvVO evvo = _e21;
        const VertexOutput_vsEvent evvo_1 = { evvo.local, evvo.info, evvo.tCol, evvo.evFlags, evvo.pos };
        return evvo_1;
    }
    EventFx e = ConstructEventFx(asuint(evPoolR.Load(ii*48+0)), asfloat(evPoolR.Load(ii*48+4)), asfloat(evPoolR.Load(ii*48+8)), asfloat(evPoolR.Load(ii*48+12)), asfloat(evPoolR.Load(ii*48+16)), asfloat(evPoolR.Load(ii*48+20)), asuint(evPoolR.Load(ii*48+24)), asuint(evPoolR.Load(ii*48+28)), asfloat(evPoolR.Load2(ii*48+32)), asfloat(evPoolR.Load2(ii*48+40)));
    if ((e.ev == 0u)) {
        EvVO _e28 = o;
        const EvVO evvo_2 = _e28;
        const VertexOutput_vsEvent evvo_2_ = { evvo_2.local, evvo_2.info, evvo_2.tCol, evvo_2.evFlags, evvo_2.pos };
        return evvo_2_;
    }
    float _e31 = eu.simT;
    age = (_e31 - e.startT);
    float _e35 = age;
    if ((_e35 < -2048.0)) {
        float _e38 = age;
        age = (_e38 + 4096.0);
    }
    float _e41 = age;
    age = max(_e41, 0.0);
    float _e44 = age;
    float u = (_e44 / max(e.dur, 0.05));
    if (!((u <= 0.0))) {
        local_1 = (u >= 1.0);
    } else {
        local_1 = true;
    }
    bool _e57 = local_1;
    if (_e57) {
        EvVO _e58 = o;
        const EvVO evvo_3 = _e58;
        const VertexOutput_vsEvent evvo_3_ = { evvo_3.local, evvo_3.info, evvo_3.tCol, evvo_3.evFlags, evvo_3.pos };
        return evvo_3_;
    }
    float _e62 = view.ppu;
    float pxScale = (e.maxSize * _e62);
    if ((pxScale < 8.0)) {
        EvVO _e66 = o;
        const EvVO evvo_4 = _e66;
        const VertexOutput_vsEvent evvo_4_ = { evvo_4.local, evvo_4.info, evvo_4.tCol, evvo_4.evFlags, evvo_4.pos };
        return evvo_4_;
    }
    bool validPair = ((e.ev & 131072u) != 0u);
    dTA = (e.apos - e.pos);
    float2 _e76 = dTA;
    float2 _e79 = view.world;
    float2 _e80 = dTA;
    float2 _e83 = view.world;
    dTA = (_e76 - (_e79 * round((_e80 / _e83))));
    float2 _e88 = dTA;
    float dist = (validPair ? length(_e88) : 0.0);
    float2 _e101 = dTA;
    if (validPair) {
        local_2 = (dist > 1e-5);
    } else {
        local_2 = false;
    }
    bool _e111 = local_2;
    float2 axis = (_e111 ? (_e101 / (max(dist, 1e-5)).xx) : float2(cos((e.seed * 6.2831855)), sin((e.seed * 6.2831855))));
    float2 perp = float2(-(axis.y), axis.x);
    uint ev = (e.ev & 31u);
    float pad = (e.tSize * ((ev == EV_KILL) ? 1.85 : 1.15));
    float2 _e130 = view.cam;
    dCam = (e.pos - _e130);
    float2 _e133 = dCam;
    float2 _e136 = view.world;
    float2 _e137 = dCam;
    float2 _e140 = view.world;
    dCam = (_e133 - (_e136 * round((_e137 / _e140))));
    float2 _e145 = dCam;
    float _e148 = view.ppu;
    float2 midPx = (_e145 * _e148);
    float2 _e153 = view.res;
    float _e158 = view.ppu;
    if (any((abs(midPx) > ((_e153 * 0.5) + (((pad * _e158) * 1.5)).xx)))) {
        EvVO _e166 = o;
        const EvVO evvo_5 = _e166;
        const VertexOutput_vsEvent evvo_5_ = { evvo_5.local, evvo_5.info, evvo_5.tCol, evvo_5.evFlags, evvo_5.pos };
        return evvo_5_;
    }
    float2 corner = ((float2(float((vi & 1u)), float((vi >> 1u))) * 2.0) - (1.0).xx);
    float2 loc = (corner * pad);
    float _e187 = view.ppu;
    float2 scr = (midPx + (((axis * loc.x) + (perp * loc.y)) * _e187));
    float _e195 = view.res.x;
    float _e204 = view.res.y;
    o.pos = float4((scr.x / (_e195 * 0.5)), (-(scr.y) / (_e204 * 0.5)), 0.0, 1.0);
    o.local = loc;
    o.info = float4(u, e.tSize, e.seed, pxScale);
    uint _e217 = e.tCol;
    float _e222 = view.pointGain;
    o.tCol = ((float4(_e217 & 0xFF, _e217 >> 8 & 0xFF, _e217 >> 16 & 0xFF, _e217 >> 24) / 255.0).xyz * _e222);
    o.evFlags = e.ev;
    EvVO _e226 = o;
    const EvVO evvo_6 = _e226;
    const VertexOutput_vsEvent evvo_6_ = { evvo_6.local, evvo_6.info, evvo_6.tCol, evvo_6.evFlags, evvo_6.pos };
    return evvo_6_;
}
