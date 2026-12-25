struct Genome {
    uint4 sig[3];
    uint4 dev;
    float radius;
    float beta;
    float force;
    float drag;
    float metab;
    float lifespan;
    float reproE;
    float share;
    float dGlint;
    float dHusk;
    float dFlesh;
    float mutRate;
    float hue;
    float sat;
    float lum;
    float size;
    float shape;
    float pulse;
    float roleHue;
    float advect;
    float swim;
    float align;
    float photo;
    uint col;
    uint parent;
    uint serial;
    float born;
    uint depth;
    float adhesion;
    float calcify;
    float topt;
    float tol;
    float4 beat;
    float4 tail;
};

struct Sway {
    uint id;
    uint vel;
    uint bend;
    float time;
    uint squash;
    uint rate;
    uint face;
    float pack;
    uint look;
    float simT;
    uint fed;
    uint shift;
    uint ev;
    uint sleep;
    float2 anchor;
    uint rawVel;
    uint faceW;
    uint bend2_;
    uint pear;
    uint pearV;
    uint visOff;
    uint visVel;
    uint mealCol;
    uint actInfo;
    uint actTime;
    float2 actTarget;
    uint ease;
    int _end_pad_0;
};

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

static const uint FIRST_LIFE = 5u;
static const uint HUSK = 2u;
static const uint NONE = 4294967295u;
static const uint EV_KILL = 1u;
static const uint EV_GRAZED = 2u;
static const uint EV_BITE = 3u;
static const uint EV_SCAVENGE = 4u;
static const uint EV_BIRTH = 5u;
static const uint EV_STARVED = 6u;
static const uint EV_OLD = 7u;
static const uint EV_SCALDED = 8u;
static const uint EV_FROZE = 10u;
static const uint EV_NEEDLE = 15u;
static const uint NOTE_MAX = 2048u;
static const uint NOTE_W = 8u;
static const uint EVFX_MAX = 256u;

cbuffer eu : register(b0) { EventU eu; }
ByteAddressBuffer ledger : register(t1);
ByteAddressBuffer genomes : register(t2);
RWByteAddressBuffer sway : register(u3);
RWByteAddressBuffer evPool : register(u4);
RWByteAddressBuffer evState : register(u5);
groupshared uint wgCursor;
groupshared uint wgDelta;
groupshared uint wgWrite;

float atan2z(float y, float x)
{
    bool local_22 = (bool)0;

    if ((x == 0.0)) {
        local_22 = (y == 0.0);
    } else {
        local_22 = false;
    }
    bool _e10 = local_22;
    return (_e10 ? 0.0 : atan2(y, x));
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

float cellTempo(uint id_1)
{
    const float _e3 = renderHash((id_1 ^ 1367130551u));
    return (0.72 + (0.84 * ((0.5 * _e3) + ((0.5 * _e3) * _e3))));
}

float actEnv(uint mode, float u)
{
    if ((mode == 1u)) {
        return sin((3.1415927 * smoothstep(0.0, 0.84, u)));
    }
    if ((mode == 2u)) {
        return sin((3.1415927 * smoothstep(0.0, 0.9, u)));
    }
    if ((mode == 3u)) {
        return (smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.18, 0.56, u)));
    }
    return (sin((3.1415927 * u)) * (0.9 + (0.1 * sin(((u * 6.2831855) * 2.0)))));
}

bool actBusy(Sway st_2)
{
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;

    uint m = (st_2.actInfo & 15u);
    uint _e4 = st_2.actTime;
    float2 aT = float2(f16tof32(_e4), f16tof32((_e4) >> 16));
    if (!((m < 1u))) {
        local_23 = (m > 4u);
    } else {
        local_23 = true;
    }
    bool _e14 = local_23;
    if (!(_e14)) {
        local_24 = (aT.y <= 0.01);
    } else {
        local_24 = true;
    }
    bool _e22 = local_24;
    if (!(_e22)) {
        local_25 = (aT.x >= aT.y);
    } else {
        local_25 = true;
    }
    bool _e30 = local_25;
    if (_e30) {
        return false;
    }
    const float _e38 = actEnv(m, clamp((aT.x / aT.y), 0.0, 1.0));
    return (_e38 > 0.15);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_2, uint n)
{
    uint a = naga_mod(id_2, n);
    uint b = naga_mod((((id_2 ^ (id_2 >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b == a) ? naga_mod((a + 1u), n) : b);
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint evSwaySlot(uint id_3)
{
    if ((id_3 == NONE)) {
        return NONE;
    }
    uint n_1 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint a_1 = naga_mod(id_3, n_1);
    uint _e10 = asuint(sway.Load(0+a_1*120));
    if ((_e10 == id_3)) {
        return a_1;
    }
    const uint _e12 = swaySlot2_(id_3, n_1);
    uint _e16 = asuint(sway.Load(0+_e12*120));
    if ((_e16 == id_3)) {
        return _e12;
    }
    return NONE;
}

float2 evWrap(float2 d)
{
    float2 _e3 = eu.world;
    float2 _e6 = eu.world;
    return (d - (_e3 * round((d / _e6))));
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint evColor(uint kind)
{
    bool local_26 = (bool)0;

    if ((kind >= FIRST_LIFE)) {
        local_26 = (kind < ((NagaBufferLength(genomes) - 0) / 224));
    } else {
        local_26 = false;
    }
    bool _e9 = local_26;
    if (_e9) {
        uint _e13 = asuint(genomes.Load(156+kind*224));
        return _e13;
    }
    if ((kind == HUSK)) {
        float4 _e20 = float4(0.68, 0.48, 0.28, 1.0);
        return (uint(round(clamp(_e20[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e20[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e20[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e20[3], 0.0, 1.0) * 255.0)) << 24);
    }
    float4 _e26 = float4(0.55, 0.62, 0.75, 1.0);
    return (uint(round(clamp(_e26[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e26[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e26[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e26[3], 0.0, 1.0) * 255.0)) << 24);
}

float evRadius(uint kind_1)
{
    bool local_27 = (bool)0;

    if ((kind_1 >= FIRST_LIFE)) {
        local_27 = (kind_1 < ((NagaBufferLength(genomes) - 0) / 224));
    } else {
        local_27 = false;
    }
    bool _e9 = local_27;
    if (_e9) {
        float _e13 = asfloat(genomes.Load(124+kind_1*224));
        return (0.085 * _e13);
    }
    if ((kind_1 == HUSK)) {
        return 0.0527;
    }
    return 0.0357;
}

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

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

Sway ConstructSway(uint arg0, uint arg1, uint arg2, float arg3, uint arg4, uint arg5, uint arg6, float arg7, uint arg8, float arg9, uint arg10, uint arg11, uint arg12, uint arg13, float2 arg14, uint arg15, uint arg16, uint arg17, uint arg18, uint arg19, uint arg20, uint arg21, uint arg22, uint arg23, uint arg24, float2 arg25, uint arg26) {
    Sway ret = (Sway)0;
    ret.id = arg0;
    ret.vel = arg1;
    ret.bend = arg2;
    ret.time = arg3;
    ret.squash = arg4;
    ret.rate = arg5;
    ret.face = arg6;
    ret.pack = arg7;
    ret.look = arg8;
    ret.simT = arg9;
    ret.fed = arg10;
    ret.shift = arg11;
    ret.ev = arg12;
    ret.sleep = arg13;
    ret.anchor = arg14;
    ret.rawVel = arg15;
    ret.faceW = arg16;
    ret.bend2_ = arg17;
    ret.pear = arg18;
    ret.pearV = arg19;
    ret.visOff = arg20;
    ret.visVel = arg21;
    ret.mealCol = arg22;
    ret.actInfo = arg23;
    ret.actTime = arg24;
    ret.actTarget = arg25;
    ret.ease = arg26;
    return ret;
}

[numthreads(256, 1, 1)]
void eventSync(uint l : SV_GroupIndex)
{
    if (l == 0) {
        wgCursor = (uint)0;
    }
    if (l == 0) {
        wgDelta = (uint)0;
    }
    if (l == 0) {
        wgWrite = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    float age = (float)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    Sway st = (Sway)0;
    bool local_5 = (bool)0;
    float2 sl = (float2)0;
    float2 evT = (float2)0;
    float2 rt = (float2)0;
    float2 vv = (float2)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    Sway st_1 = (Sway)0;
    float2 rt_1 = (float2)0;
    float2 vv_1 = (float2)0;
    float2 rt_2 = (float2)0;
    float2 pv = (float2)0;
    float2 evT_1 = (float2)0;
    uint aMode = 1u;
    float aDur = (float)0;
    float2 vv_2 = (float2)0;
    float dur = 0.0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;

    if ((l == 0u)) {
        uint _e6 = eu.noteBase;
        uint head = asuint(ledger.Load(_e6*4));
        uint _e11 = eu.reset;
        if ((_e11 != 0u)) {
            evState.Store(0, asuint(head));
            evState.Store(4, asuint(0u));
            wgCursor = head;
            wgDelta = 0u;
            wgWrite = 0u;
        } else {
            uint prev = asuint(evState.Load(0));
            uint delta = min((head - prev), 128u);
            wgCursor = (head - delta);
            wgDelta = delta;
            uint _e36 = asuint(evState.Load(4));
            wgWrite = _e36;
            evState.Store(0, asuint(head));
            uint _e42 = wgWrite;
            evState.Store(4, asuint(naga_mod((_e42 + delta), EVFX_MAX)));
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e48 = eu.reset;
    if ((_e48 != 0u)) {
        evPool.Store(0+l*48, asuint(0u));
        return;
    }
    EventFx cur = ConstructEventFx(asuint(evPool.Load(l*48+0)), asfloat(evPool.Load(l*48+4)), asfloat(evPool.Load(l*48+8)), asfloat(evPool.Load(l*48+12)), asfloat(evPool.Load(l*48+16)), asfloat(evPool.Load(l*48+20)), asuint(evPool.Load(l*48+24)), asuint(evPool.Load(l*48+28)), asfloat(evPool.Load2(l*48+32)), asfloat(evPool.Load2(l*48+40)));
    if ((cur.ev != 0u)) {
        float _e63 = eu.simT;
        age = (_e63 - cur.startT);
        float _e67 = age;
        if ((_e67 < -2048.0)) {
            float _e70 = age;
            age = (_e70 + 4096.0);
        }
        float _e73 = age;
        age = max(_e73, 0.0);
        float _e76 = age;
        if (!((_e76 >= cur.dur))) {
            float _e82 = age;
            local = (_e82 > 10.0);
        } else {
            local = true;
        }
        bool _e86 = local;
        if (_e86) {
            evPool.Store(0+l*48, asuint(0u));
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint delta_1 = wgDelta;
    if ((l >= delta_1)) {
        return;
    }
    uint _e95 = wgCursor;
    uint recIdx = naga_mod((_e95 + l), NOTE_MAX);
    uint _e101 = eu.noteBase;
    uint o = ((_e101 + 4u) + (recIdx * NOTE_W));
    uint w0_ = asuint(ledger.Load(o*4));
    uint ev = (w0_ & 31u);
    uint tKind = ((w0_ >> 5u) & 1023u);
    uint aKind = ((w0_ >> 15u) & 1023u);
    uint tid = asuint(ledger.Load((o + 1u)*4));
    uint aid = asuint(ledger.Load((o + 2u)*4));
    uint _e134 = asuint(ledger.Load((o + 3u)*4));
    uint _e140 = asuint(ledger.Load((o + 4u)*4));
    float2 pos = float2(asfloat(_e134), asfloat(_e140));
    uint _e147 = asuint(ledger.Load((o + 6u)*4));
    uint _e153 = asuint(ledger.Load((o + 7u)*4));
    float2 apos = float2(asfloat(_e147), asfloat(_e153));
    const uint _e156 = evColor(tKind);
    const float _e157 = evRadius(tKind);
    const float _e158 = evRadius(aKind);
    const float _e165 = renderHash(((tid ^ (aid * 7919u)) ^ (recIdx * 2654435761u)));
    const float2 _e167 = evWrap((pos - apos));
    float distAT = length(_e167);
    if ((aid != NONE)) {
        local_1 = (distAT > 1e-5);
    } else {
        local_1 = false;
    }
    bool _e176 = local_1;
    if (_e176) {
        local_2 = (distAT < ((4.5 * (_e157 + _e158)) + 0.15));
    } else {
        local_2 = false;
    }
    bool validPair = local_2;
    float2 dirAT = ((distAT > 1e-5) ? (_e167 / (distAT).xx) : float2(cos((_e165 * 6.2831855)), sin((_e165 * 6.2831855))));
    const float _e201 = atan2z(dirAT.y, dirAT.x);
    const float _e206 = atan2z(-(dirAT.y), -(dirAT.x));
    if ((ev == EV_KILL)) {
        local_3 = validPair;
    } else {
        local_3 = false;
    }
    bool _e212 = local_3;
    if (_e212) {
        local_4 = (_e158 >= (_e157 * 0.88));
    } else {
        local_4 = false;
    }
    bool engulf = local_4;
    uint angATByte = (naga_f2u32((frac((_e201 / 6.2831855)) * 256.0)) & 255u);
    uint angTAByte = (naga_f2u32((frac((_e206 / 6.2831855)) * 256.0)) & 255u);
    uint tRadByte = naga_f2u32(clamp(((_e157 / 0.4) * 255.0), 0.0, 255.0));
    uint aRadByte = naga_f2u32(clamp(((_e158 / 0.4) * 255.0), 0.0, 255.0));
    const float _e252 = cellTempo(tid);
    const float _e253 = cellTempo(aid);
    float aTempo = ((aid != NONE) ? _e253 : 1.0);
    float sizeSlow = clamp(pow((max(max(_e158, _e157), 0.04) / 0.1), 0.25), 0.86, 1.28);
    float evRand = (0.72 + (1.04 * ((0.45 * _e165) + ((0.55 * _e165) * _e165))));
    float evSlow = clamp(((evRand * lerp(1.0, aTempo, 0.55)) * sizeSlow), 0.68, 2.05);
    const uint _e286 = evSwaySlot(tid);
    if ((_e286 != NONE)) {
        Sway _e291 = ConstructSway(asuint(sway.Load(_e286*120+0)), asuint(sway.Load(_e286*120+4)), asuint(sway.Load(_e286*120+8)), asfloat(sway.Load(_e286*120+12)), asuint(sway.Load(_e286*120+16)), asuint(sway.Load(_e286*120+20)), asuint(sway.Load(_e286*120+24)), asfloat(sway.Load(_e286*120+28)), asuint(sway.Load(_e286*120+32)), asfloat(sway.Load(_e286*120+36)), asuint(sway.Load(_e286*120+40)), asuint(sway.Load(_e286*120+44)), asuint(sway.Load(_e286*120+48)), asuint(sway.Load(_e286*120+52)), asfloat(sway.Load2(_e286*120+56)), asuint(sway.Load(_e286*120+64)), asuint(sway.Load(_e286*120+68)), asuint(sway.Load(_e286*120+72)), asuint(sway.Load(_e286*120+76)), asuint(sway.Load(_e286*120+80)), asuint(sway.Load(_e286*120+84)), asuint(sway.Load(_e286*120+88)), asuint(sway.Load(_e286*120+92)), asuint(sway.Load(_e286*120+96)), asuint(sway.Load(_e286*120+100)), asfloat(sway.Load2(_e286*120+104)), asuint(sway.Load(_e286*120+112)));
        st = _e291;
        if (!((ev == EV_BITE))) {
            local_5 = (ev == EV_GRAZED);
        } else {
            local_5 = true;
        }
        bool _e301 = local_5;
        if (_e301) {
            uint _e304 = st.look;
            st.look = ((_e304 & 4292878335u) | (angTAByte << 13u));
            uint _e311 = st.sleep;
            sl = float2(f16tof32(_e311), f16tof32((_e311) >> 16));
            float _e316 = sl.y;
            sl.y = min(1.0, (_e316 + ((ev == EV_GRAZED) ? 1.0 : 0.58)));
            float2 _e326 = sl;
            st.sleep = (f32tof16(_e326[0]) | f32tof16(_e326[1]) << 16);
            uint _e329 = st.ev;
            evT = float2(f16tof32(_e329), f16tof32((_e329) >> 16));
            evT.x = 0.0;
            float2 _e335 = evT;
            st.ev = (f32tof16(_e335[0]) | f32tof16(_e335[1]) << 16);
            uint _e338 = st.rate;
            rt = float2(f16tof32(_e338), f16tof32((_e338) >> 16));
            float2 _e341 = rt;
            rt = (_e341 + (((ev == EV_GRAZED) ? 9.0 : 7.5) * float2(cos((2.0 * _e206)), sin((2.0 * _e206)))));
            float2 _e357 = rt;
            st.rate = (f32tof16(_e357[0]) | f32tof16(_e357[1]) << 16);
            if (validPair) {
                uint _e360 = st.visVel;
                vv = float2(f16tof32(_e360), f16tof32((_e360) >> 16));
                float2 _e363 = vv;
                vv = (_e363 + (dirAT * min((_e157 * 2.6), 0.35)));
                float2 _e371 = vv;
                st.visVel = (f32tof16(_e371[0]) | f32tof16(_e371[1]) << 16);
            }
            if ((ev == EV_GRAZED)) {
                uint _e377 = st.look;
                st.look = ((_e377 & 4232052735u) | (ev << 22u));
                if (validPair) {
                    Sway _e385 = st;
                    const bool _e386 = actBusy(_e385);
                    local_6 = !(_e386);
                } else {
                    local_6 = false;
                }
                bool _e389 = local_6;
                if (_e389) {
                    st.actInfo = ((7u | (angTAByte << 4u)) | (aRadByte << 12u));
                    float2 _e402 = float2(0.0, (1.152 * _e252));
                    st.actTime = (f32tof16(_e402[0]) | f32tof16(_e402[1]) << 16);
                    st.actTarget = apos;
                }
            }
            Sway _e407 = st;
            {
                Sway _value4 = _e407;
                sway.Store(_e286*120+0, asuint(_value4.id));
                sway.Store(_e286*120+4, asuint(_value4.vel));
                sway.Store(_e286*120+8, asuint(_value4.bend));
                sway.Store(_e286*120+12, asuint(_value4.time));
                sway.Store(_e286*120+16, asuint(_value4.squash));
                sway.Store(_e286*120+20, asuint(_value4.rate));
                sway.Store(_e286*120+24, asuint(_value4.face));
                sway.Store(_e286*120+28, asuint(_value4.pack));
                sway.Store(_e286*120+32, asuint(_value4.look));
                sway.Store(_e286*120+36, asuint(_value4.simT));
                sway.Store(_e286*120+40, asuint(_value4.fed));
                sway.Store(_e286*120+44, asuint(_value4.shift));
                sway.Store(_e286*120+48, asuint(_value4.ev));
                sway.Store(_e286*120+52, asuint(_value4.sleep));
                sway.Store2(_e286*120+56, asuint(_value4.anchor));
                sway.Store(_e286*120+64, asuint(_value4.rawVel));
                sway.Store(_e286*120+68, asuint(_value4.faceW));
                sway.Store(_e286*120+72, asuint(_value4.bend2_));
                sway.Store(_e286*120+76, asuint(_value4.pear));
                sway.Store(_e286*120+80, asuint(_value4.pearV));
                sway.Store(_e286*120+84, asuint(_value4.visOff));
                sway.Store(_e286*120+88, asuint(_value4.visVel));
                sway.Store(_e286*120+92, asuint(_value4.mealCol));
                sway.Store(_e286*120+96, asuint(_value4.actInfo));
                sway.Store(_e286*120+100, asuint(_value4.actTime));
                sway.Store2(_e286*120+104, asuint(_value4.actTarget));
                sway.Store(_e286*120+112, asuint(_value4.ease));
            }
        } else {
            if (!((ev == EV_KILL))) {
                local_7 = (ev == EV_SCALDED);
            } else {
                local_7 = true;
            }
            bool _e416 = local_7;
            if (!(_e416)) {
                local_8 = (ev == EV_FROZE);
            } else {
                local_8 = true;
            }
            bool _e423 = local_8;
            if (!(_e423)) {
                local_9 = (ev == EV_STARVED);
            } else {
                local_9 = true;
            }
            bool _e430 = local_9;
            if (!(_e430)) {
                local_10 = (ev == EV_OLD);
            } else {
                local_10 = true;
            }
            bool _e437 = local_10;
            if (!(_e437)) {
                local_11 = (ev == EV_NEEDLE);
            } else {
                local_11 = true;
            }
            bool _e444 = local_11;
            if (_e444) {
                if ((ev == EV_KILL)) {
                    local_12 = validPair;
                } else {
                    local_12 = false;
                }
                bool _e450 = local_12;
                if (_e450) {
                    uint _e453 = st.look;
                    st.look = ((_e453 & 4292878335u) | (angTAByte << 13u));
                    uint tMode = (engulf ? 5u : 6u);
                    st.actInfo = ((tMode | (angTAByte << 4u)) | (aRadByte << 12u));
                    float2 _e473 = float2(0.0, (0.9 * _e252));
                    st.actTime = (f32tof16(_e473[0]) | f32tof16(_e473[1]) << 16);
                    st.actTarget = apos;
                }
                uint _e478 = st.look;
                st.look = ((_e478 & 4232052735u) | ((ev & 15u) << 22u));
                Sway _e488 = st;
                {
                    Sway _value5 = _e488;
                    sway.Store(_e286*120+0, asuint(_value5.id));
                    sway.Store(_e286*120+4, asuint(_value5.vel));
                    sway.Store(_e286*120+8, asuint(_value5.bend));
                    sway.Store(_e286*120+12, asuint(_value5.time));
                    sway.Store(_e286*120+16, asuint(_value5.squash));
                    sway.Store(_e286*120+20, asuint(_value5.rate));
                    sway.Store(_e286*120+24, asuint(_value5.face));
                    sway.Store(_e286*120+28, asuint(_value5.pack));
                    sway.Store(_e286*120+32, asuint(_value5.look));
                    sway.Store(_e286*120+36, asuint(_value5.simT));
                    sway.Store(_e286*120+40, asuint(_value5.fed));
                    sway.Store(_e286*120+44, asuint(_value5.shift));
                    sway.Store(_e286*120+48, asuint(_value5.ev));
                    sway.Store(_e286*120+52, asuint(_value5.sleep));
                    sway.Store2(_e286*120+56, asuint(_value5.anchor));
                    sway.Store(_e286*120+64, asuint(_value5.rawVel));
                    sway.Store(_e286*120+68, asuint(_value5.faceW));
                    sway.Store(_e286*120+72, asuint(_value5.bend2_));
                    sway.Store(_e286*120+76, asuint(_value5.pear));
                    sway.Store(_e286*120+80, asuint(_value5.pearV));
                    sway.Store(_e286*120+84, asuint(_value5.visOff));
                    sway.Store(_e286*120+88, asuint(_value5.visVel));
                    sway.Store(_e286*120+92, asuint(_value5.mealCol));
                    sway.Store(_e286*120+96, asuint(_value5.actInfo));
                    sway.Store(_e286*120+100, asuint(_value5.actTime));
                    sway.Store2(_e286*120+104, asuint(_value5.actTarget));
                    sway.Store(_e286*120+112, asuint(_value5.ease));
                }
            } else {
                if ((ev == EV_SCAVENGE)) {
                    local_13 = validPair;
                } else {
                    local_13 = false;
                }
                bool _e494 = local_13;
                if (_e494) {
                    st.actInfo = 8u;
                    st.actTarget = apos;
                    Sway _e500 = st;
                    {
                        Sway _value6 = _e500;
                        sway.Store(_e286*120+0, asuint(_value6.id));
                        sway.Store(_e286*120+4, asuint(_value6.vel));
                        sway.Store(_e286*120+8, asuint(_value6.bend));
                        sway.Store(_e286*120+12, asuint(_value6.time));
                        sway.Store(_e286*120+16, asuint(_value6.squash));
                        sway.Store(_e286*120+20, asuint(_value6.rate));
                        sway.Store(_e286*120+24, asuint(_value6.face));
                        sway.Store(_e286*120+28, asuint(_value6.pack));
                        sway.Store(_e286*120+32, asuint(_value6.look));
                        sway.Store(_e286*120+36, asuint(_value6.simT));
                        sway.Store(_e286*120+40, asuint(_value6.fed));
                        sway.Store(_e286*120+44, asuint(_value6.shift));
                        sway.Store(_e286*120+48, asuint(_value6.ev));
                        sway.Store(_e286*120+52, asuint(_value6.sleep));
                        sway.Store2(_e286*120+56, asuint(_value6.anchor));
                        sway.Store(_e286*120+64, asuint(_value6.rawVel));
                        sway.Store(_e286*120+68, asuint(_value6.faceW));
                        sway.Store(_e286*120+72, asuint(_value6.bend2_));
                        sway.Store(_e286*120+76, asuint(_value6.pear));
                        sway.Store(_e286*120+80, asuint(_value6.pearV));
                        sway.Store(_e286*120+84, asuint(_value6.visOff));
                        sway.Store(_e286*120+88, asuint(_value6.visVel));
                        sway.Store(_e286*120+92, asuint(_value6.mealCol));
                        sway.Store(_e286*120+96, asuint(_value6.actInfo));
                        sway.Store(_e286*120+100, asuint(_value6.actTime));
                        sway.Store2(_e286*120+104, asuint(_value6.actTarget));
                        sway.Store(_e286*120+112, asuint(_value6.ease));
                    }
                }
            }
        }
    }
    const uint _e501 = evSwaySlot(aid);
    if ((_e501 != NONE)) {
        if (!((ev == EV_BITE))) {
            local_15 = (ev == EV_GRAZED);
        } else {
            local_15 = true;
        }
        bool _e514 = local_15;
        if (!(_e514)) {
            local_16 = (ev == EV_KILL);
        } else {
            local_16 = true;
        }
        bool _e521 = local_16;
        if (!(_e521)) {
            local_17 = (ev == EV_SCAVENGE);
        } else {
            local_17 = true;
        }
        bool _e528 = local_17;
        if (!(_e528)) {
            local_18 = (ev == EV_BIRTH);
        } else {
            local_18 = true;
        }
        bool _e535 = local_18;
        local_14 = _e535;
    } else {
        local_14 = false;
    }
    bool _e537 = local_14;
    if (_e537) {
        Sway _e540 = ConstructSway(asuint(sway.Load(_e501*120+0)), asuint(sway.Load(_e501*120+4)), asuint(sway.Load(_e501*120+8)), asfloat(sway.Load(_e501*120+12)), asuint(sway.Load(_e501*120+16)), asuint(sway.Load(_e501*120+20)), asuint(sway.Load(_e501*120+24)), asfloat(sway.Load(_e501*120+28)), asuint(sway.Load(_e501*120+32)), asfloat(sway.Load(_e501*120+36)), asuint(sway.Load(_e501*120+40)), asuint(sway.Load(_e501*120+44)), asuint(sway.Load(_e501*120+48)), asuint(sway.Load(_e501*120+52)), asfloat(sway.Load2(_e501*120+56)), asuint(sway.Load(_e501*120+64)), asuint(sway.Load(_e501*120+68)), asuint(sway.Load(_e501*120+72)), asuint(sway.Load(_e501*120+76)), asuint(sway.Load(_e501*120+80)), asuint(sway.Load(_e501*120+84)), asuint(sway.Load(_e501*120+88)), asuint(sway.Load(_e501*120+92)), asuint(sway.Load(_e501*120+96)), asuint(sway.Load(_e501*120+100)), asfloat(sway.Load2(_e501*120+104)), asuint(sway.Load(_e501*120+112)));
        st_1 = _e540;
        uint _e543 = st_1.face;
        float2 faceA = float2(f16tof32(_e543), f16tof32((_e543) >> 16));
        float2 lungeLocal = float2(dot(dirAT, faceA), dot(dirAT, float2(-(faceA.y), faceA.x)));
        if ((ev == EV_BIRTH)) {
            uint _e555 = st_1.rate;
            rt_1 = float2(f16tof32(_e555), f16tof32((_e555) >> 16));
            float2 _e558 = rt_1;
            rt_1 = (_e558 + (4.8 * float2(cos((2.0 * _e201)), sin((2.0 * _e201)))));
            float2 _e570 = rt_1;
            st_1.rate = (f32tof16(_e570[0]) | f32tof16(_e570[1]) << 16);
            if (validPair) {
                uint _e573 = st_1.visVel;
                vv_1 = float2(f16tof32(_e573), f16tof32((_e573) >> 16));
                float2 _e576 = vv_1;
                vv_1 = (_e576 - (dirAT * min((_e158 * 1.4), 0.22)));
                float2 _e584 = vv_1;
                st_1.visVel = (f32tof16(_e584[0]) | f32tof16(_e584[1]) << 16);
            }
        } else {
            uint _e587 = st_1.rate;
            rt_2 = float2(f16tof32(_e587), f16tof32((_e587) >> 16));
            float lungeKill = ((ev == EV_KILL) ? 10.5 : 6.8);
            float lungeK = ((ev == EV_SCAVENGE) ? 4.6 : lungeKill);
            float2 _e599 = rt_2;
            rt_2 = (_e599 - (lungeK * float2(cos((2.0 * _e201)), sin((2.0 * _e201)))));
            float2 _e610 = rt_2;
            st_1.rate = (f32tof16(_e610[0]) | f32tof16(_e610[1]) << 16);
            uint _e613 = st_1.pearV;
            pv = float2(f16tof32(_e613), f16tof32((_e613) >> 16));
            float2 _e616 = pv;
            pv = (_e616 + (lungeLocal * ((ev == EV_KILL) ? 8.2 : 5.5)));
            float2 _e625 = pv;
            st_1.pearV = (f32tof16(_e625[0]) | f32tof16(_e625[1]) << 16);
            uint _e628 = st_1.ev;
            evT_1 = float2(f16tof32(_e628), f16tof32((_e628) >> 16));
            evT_1.y = 0.0;
            float2 _e634 = evT_1;
            st_1.ev = (f32tof16(_e634[0]) | f32tof16(_e634[1]) << 16);
            float4 _e641 = float4(0.78, 0.56, 0.3, 1.0);
            st_1.mealCol = ((ev == EV_SCAVENGE) ? (uint(round(clamp(_e641[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e641[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e641[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e641[3], 0.0, 1.0) * 255.0)) << 24) : _e156);
            if (validPair) {
                aDur = (0.65 * evSlow);
                if ((ev == EV_GRAZED)) {
                    aMode = 1u;
                    aDur = max((0.78 * evSlow), ((1.152 * _e252) * 0.78));
                } else {
                    if ((ev == EV_KILL)) {
                        aMode = (engulf ? 2u : 3u);
                        aDur = (engulf ? ((0.9 * _e252) * lerp(0.98, 1.18, _e165)) : (0.58 * evSlow));
                    } else {
                        if ((ev == EV_SCAVENGE)) {
                            aMode = 4u;
                            aDur = (0.74 * evSlow);
                        }
                    }
                }
                Sway _e680 = st_1;
                const bool _e681 = actBusy(_e680);
                if (!(_e681)) {
                    uint _e684 = aMode;
                    st_1.actInfo = ((_e684 | (angATByte << 4u)) | (tRadByte << 12u));
                    float _e692 = aDur;
                    float2 _e694 = float2(0.0, _e692);
                    st_1.actTime = (f32tof16(_e694[0]) | f32tof16(_e694[1]) << 16);
                    st_1.actTarget = pos;
                }
                uint _e698 = st_1.visVel;
                vv_2 = float2(f16tof32(_e698), f16tof32((_e698) >> 16));
                float2 _e701 = vv_2;
                vv_2 = (_e701 + (dirAT * min((_e158 * ((ev == EV_KILL) ? 3.2 : 2.2)), 0.42)));
                float2 _e713 = vv_2;
                st_1.visVel = (f32tof16(_e713[0]) | f32tof16(_e713[1]) << 16);
            }
        }
        Sway _e717 = st_1;
        {
            Sway _value3 = _e717;
            sway.Store(_e501*120+0, asuint(_value3.id));
            sway.Store(_e501*120+4, asuint(_value3.vel));
            sway.Store(_e501*120+8, asuint(_value3.bend));
            sway.Store(_e501*120+12, asuint(_value3.time));
            sway.Store(_e501*120+16, asuint(_value3.squash));
            sway.Store(_e501*120+20, asuint(_value3.rate));
            sway.Store(_e501*120+24, asuint(_value3.face));
            sway.Store(_e501*120+28, asuint(_value3.pack));
            sway.Store(_e501*120+32, asuint(_value3.look));
            sway.Store(_e501*120+36, asuint(_value3.simT));
            sway.Store(_e501*120+40, asuint(_value3.fed));
            sway.Store(_e501*120+44, asuint(_value3.shift));
            sway.Store(_e501*120+48, asuint(_value3.ev));
            sway.Store(_e501*120+52, asuint(_value3.sleep));
            sway.Store2(_e501*120+56, asuint(_value3.anchor));
            sway.Store(_e501*120+64, asuint(_value3.rawVel));
            sway.Store(_e501*120+68, asuint(_value3.faceW));
            sway.Store(_e501*120+72, asuint(_value3.bend2_));
            sway.Store(_e501*120+76, asuint(_value3.pear));
            sway.Store(_e501*120+80, asuint(_value3.pearV));
            sway.Store(_e501*120+84, asuint(_value3.visOff));
            sway.Store(_e501*120+88, asuint(_value3.visVel));
            sway.Store(_e501*120+92, asuint(_value3.mealCol));
            sway.Store(_e501*120+96, asuint(_value3.actInfo));
            sway.Store(_e501*120+100, asuint(_value3.actTime));
            sway.Store2(_e501*120+104, asuint(_value3.actTarget));
            sway.Store(_e501*120+112, asuint(_value3.ease));
        }
    }
    float fxTempo = clamp((evRand * 0.92), 0.74, 1.65);
    switch(ev) {
        case 1u: {
            if (!(engulf)) {
                dur = (0.68 * fxTempo);
            }
            break;
        }
        case 2u: {
            dur = (0.5 * fxTempo);
            break;
        }
        case 3u: {
            dur = (0.42 * fxTempo);
            break;
        }
        case 4u: {
            dur = (0.5 * fxTempo);
            break;
        }
        case 13u: {
            dur = (0.72 * fxTempo);
            break;
        }
        default: {
            dur = 0.0;
            break;
        }
    }
    float _e737 = dur;
    if ((_e737 <= 0.0)) {
        return;
    }
    if (validPair) {
        if (!((ev == EV_BITE))) {
            local_20 = (ev == EV_GRAZED);
        } else {
            local_20 = true;
        }
        bool _e754 = local_20;
        if (!(_e754)) {
            local_21 = (ev == EV_KILL);
        } else {
            local_21 = true;
        }
        bool _e761 = local_21;
        local_19 = _e761;
    } else {
        local_19 = false;
    }
    bool _e763 = local_19;
    float2 releasePos = (_e763 ? (pos - (dirAT * (_e157 * 0.78))) : pos);
    uint _e766 = wgWrite;
    uint outSlot = naga_mod((_e766 + l), EVFX_MAX);
    float _e778 = eu.simT;
    float _e779 = dur;
    {
        EventFx _value2 = ConstructEventFx((ev | (validPair ? 131072u : 0u)), _e778, _e779, _e157, max(_e157, _e158), _e165, _e156, 0u, releasePos, apos);
        evPool.Store(outSlot*48+0, asuint(_value2.ev));
        evPool.Store(outSlot*48+4, asuint(_value2.startT));
        evPool.Store(outSlot*48+8, asuint(_value2.dur));
        evPool.Store(outSlot*48+12, asuint(_value2.tSize));
        evPool.Store(outSlot*48+16, asuint(_value2.maxSize));
        evPool.Store(outSlot*48+20, asuint(_value2.seed));
        evPool.Store(outSlot*48+24, asuint(_value2.tCol));
        evPool.Store(outSlot*48+28, asuint(_value2.pad));
        evPool.Store2(outSlot*48+32, asuint(_value2.pos));
        evPool.Store2(outSlot*48+40, asuint(_value2.apos));
    }
    return;
}
