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

struct FlagU {
    int4 first[2];
    uint4 count[2];
    uint4 grid;
    float4 waves[4];
    float4 wavePh;
    float4 weather;
    float4 anim;
};

struct Flagellum {
    uint id;
    float time;
    float phase;
    float effort;
    float2 root;
    uint n1_;
    uint n2_;
    uint n3_;
    uint n4_;
    uint n5_;
    uint info;
};

static const uint FIRST_LIFE = 5u;
static const uint CYST = 14u;
static const uint NONE = 4294967295u;
static const uint FLAG_LIVE_AT = 524289u;

cbuffer fu : register(b0) { FlagU fu; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer cellStart : register(t4);
ByteAddressBuffer sway : register(t5);
RWByteAddressBuffer flagella : register(u6);
RWByteAddressBuffer flagList : register(u7);
RWByteAddressBuffer flagArgs : register(u8);

float atan2z(float y, float x)
{
    bool local_17 = (bool)0;

    if ((x == 0.0)) {
        local_17 = (y == 0.0);
    } else {
        local_17 = false;
    }
    bool _e10 = local_17;
    return (_e10 ? 0.0 : atan2(y, x));
}

float2 dirz(float2 v)
{
    return ((dot(v, v) > 1e-20) ? normalize(v) : float2(1.0, 0.0));
}

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

uint pcgHash(uint v_1)
{
    uint s_1 = ((v_1 * 747796405u) + 2891336453u);
    uint w = (((s_1 >> ((s_1 >> 28u) + 4u)) ^ s_1) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

uint orderOf(uint info_1)
{
    return (info_1 >> 30u);
}

bool tailCell(Genome g, uint info_2)
{
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;

    if ((g.dev.x < 2147483648u)) {
        local_18 = (g.adhesion > 0.15);
    } else {
        local_18 = false;
    }
    bool _e12 = local_18;
    if (_e12) {
        local_19 = (g.tail.x > 0.0);
    } else {
        local_19 = false;
    }
    bool _e20 = local_19;
    if (_e20) {
        const uint _e23 = orderOf(info_2);
        local_20 = (_e23 == 2u);
    } else {
        local_20 = false;
    }
    bool _e27 = local_20;
    return _e27;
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

float2 actLungeStep(uint mode_1, float u_1, float2 dLive, float myR, float partR)
{
    bool local_21 = (bool)0;
    float gap = 0.0;

    float dist = length(dLive);
    float reach = ((4.2 * (myR + partR)) + 0.15);
    if (!((dist < 0.0001))) {
        local_21 = (dist > reach);
    } else {
        local_21 = true;
    }
    bool _e18 = local_21;
    if (_e18) {
        return (0.0).xx;
    }
    if ((mode_1 == 1u)) {
        gap = clamp((dist - ((myR + partR) * 0.8)), 0.0, (myR * 1.45));
    } else {
        if ((mode_1 == 2u)) {
            gap = clamp((dist - (myR * 0.1)), 0.0, (myR * 1.55));
        } else {
            if ((mode_1 == 3u)) {
                gap = clamp((dist - ((myR + partR) * 0.82)), 0.0, (myR * 1.35));
            } else {
                gap = clamp((dist - ((myR + partR) * 0.54)), 0.0, (myR * 1.4));
            }
        }
    }
    float _e62 = gap;
    const float _e63 = actEnv(mode_1, u_1);
    return ((dLive / (dist).xx) * ((_e62 * _e63) * (1.0 - smoothstep((0.75 * reach), reach, dist))));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_1, uint n)
{
    uint a = naga_mod(id_1, n);
    uint b = naga_mod((((id_1 ^ (id_1 >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b == a) ? naga_mod((a + 1u), n) : b);
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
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

Sway flagSwayAt(uint id_2)
{
    uint n_1 = ((NagaBufferLength(sway) - 0) / 120);
    Sway st = ConstructSway(asuint(sway.Load(naga_mod(id_2, n_1)*120+0)), asuint(sway.Load(naga_mod(id_2, n_1)*120+4)), asuint(sway.Load(naga_mod(id_2, n_1)*120+8)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+12)), asuint(sway.Load(naga_mod(id_2, n_1)*120+16)), asuint(sway.Load(naga_mod(id_2, n_1)*120+20)), asuint(sway.Load(naga_mod(id_2, n_1)*120+24)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+28)), asuint(sway.Load(naga_mod(id_2, n_1)*120+32)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+36)), asuint(sway.Load(naga_mod(id_2, n_1)*120+40)), asuint(sway.Load(naga_mod(id_2, n_1)*120+44)), asuint(sway.Load(naga_mod(id_2, n_1)*120+48)), asuint(sway.Load(naga_mod(id_2, n_1)*120+52)), asfloat(sway.Load2(naga_mod(id_2, n_1)*120+56)), asuint(sway.Load(naga_mod(id_2, n_1)*120+64)), asuint(sway.Load(naga_mod(id_2, n_1)*120+68)), asuint(sway.Load(naga_mod(id_2, n_1)*120+72)), asuint(sway.Load(naga_mod(id_2, n_1)*120+76)), asuint(sway.Load(naga_mod(id_2, n_1)*120+80)), asuint(sway.Load(naga_mod(id_2, n_1)*120+84)), asuint(sway.Load(naga_mod(id_2, n_1)*120+88)), asuint(sway.Load(naga_mod(id_2, n_1)*120+92)), asuint(sway.Load(naga_mod(id_2, n_1)*120+96)), asuint(sway.Load(naga_mod(id_2, n_1)*120+100)), asfloat(sway.Load2(naga_mod(id_2, n_1)*120+104)), asuint(sway.Load(naga_mod(id_2, n_1)*120+112)));
    if ((st.id == id_2)) {
        const Sway sway_1 = st;
        return sway_1;
    }
    const uint _e10 = swaySlot2_(id_2, n_1);
    Sway _e12 = ConstructSway(asuint(sway.Load(_e10*120+0)), asuint(sway.Load(_e10*120+4)), asuint(sway.Load(_e10*120+8)), asfloat(sway.Load(_e10*120+12)), asuint(sway.Load(_e10*120+16)), asuint(sway.Load(_e10*120+20)), asuint(sway.Load(_e10*120+24)), asfloat(sway.Load(_e10*120+28)), asuint(sway.Load(_e10*120+32)), asfloat(sway.Load(_e10*120+36)), asuint(sway.Load(_e10*120+40)), asuint(sway.Load(_e10*120+44)), asuint(sway.Load(_e10*120+48)), asuint(sway.Load(_e10*120+52)), asfloat(sway.Load2(_e10*120+56)), asuint(sway.Load(_e10*120+64)), asuint(sway.Load(_e10*120+68)), asuint(sway.Load(_e10*120+72)), asuint(sway.Load(_e10*120+76)), asuint(sway.Load(_e10*120+80)), asuint(sway.Load(_e10*120+84)), asuint(sway.Load(_e10*120+88)), asuint(sway.Load(_e10*120+92)), asuint(sway.Load(_e10*120+96)), asuint(sway.Load(_e10*120+100)), asfloat(sway.Load2(_e10*120+104)), asuint(sway.Load(_e10*120+112)));
    const Sway sway_2 = _e12;
    return sway_2;
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint flagSlotOf(uint id_3, float now)
{
    float age = (float)0;
    bool local_22 = (bool)0;

    uint n_2 = ((NagaBufferLengthRW(flagella) - 0) / 48);
    uint a_1 = naga_mod(id_3, n_2);
    uint _e8 = asuint(flagella.Load(0+a_1*48));
    if ((_e8 == id_3)) {
        return a_1;
    }
    float _e13 = asfloat(flagella.Load(4+a_1*48));
    age = (now - _e13);
    float _e16 = age;
    if ((_e16 < 0.0)) {
        float _e19 = age;
        age = (_e19 + 4096.0);
    }
    const uint _e22 = swaySlot2_(id_3, n_2);
    uint _e26 = asuint(flagella.Load(0+_e22*48));
    if (!((_e26 == id_3))) {
        float _e31 = age;
        local_22 = (_e31 < 0.5);
    } else {
        local_22 = true;
    }
    bool _e35 = local_22;
    return (_e35 ? _e22 : a_1);
}

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 flagCellRange(uint3 wg_1)
{
    uint v_3 = wg_1.z;
    uint4 _e6 = fu.count[v_3];
    if (any((wg_1.xy >= _e6.xy))) {
        return (0u).xx;
    }
    uint4 _e14 = fu.grid;
    int2 g_1 = int2(_e14.xy);
    int4 _e20 = fu.first[v_3];
    int2 at = asint(asuint(_e20.xy) + asuint(int2(wg_1.xy)));
    if ((v_3 == 1u)) {
        int4 _e30 = fu.first[0];
        int4 _e36 = fu.first[0];
        int2 o = asint(asuint(asint(asuint(at) - asuint(_e30.xy))) - asuint(asint(asuint(g_1) * asuint(naga_f2i32(floor((float2(asint(asuint(at) - asuint(_e36.xy))) / float2(g_1))))))));
        uint4 _e50 = fu.count[0];
        if (all((uint2(o) < _e50.xy))) {
            return (0u).xx;
        }
    }
    int2 c = naga_mod(asint(asuint(naga_mod(at, g_1)) + asuint(g_1)), g_1);
    uint _e64 = fu.grid.x;
    uint cell = ((uint(c.y) * _e64) + uint(c.x));
    uint s0_ = asuint(cellStart.Load(cell*4));
    uint lv = asuint(cellStart.Load((FLAG_LIVE_AT + cell)*4));
    uint _e82 = asuint(cellStart.Load((cell + 1u)*4));
    return uint2(s0_, min((s0_ + lv), _e82));
}

float2 flagFlowAt(float2 pos, float t)
{
    float2 v_2 = (0.0).xx;
    uint k_3 = 0u;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e51 = k_3;
            k_3 = (_e51 + 1u);
        }
        loop_init = false;
        uint _e7 = k_3;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e12 = k_3;
            float4 w_1 = fu.waves[_e12];
            float _e26 = fu.weather.z;
            uint _e31 = k_3;
            float _e33 = fu.wavePh[_e31];
            float ph = ((((w_1.x * pos.x) + (w_1.y * pos.y)) + (w_1.z * _e26)) + _e33);
            float2 _e35 = v_2;
            v_2 = (_e35 + (float2(w_1.y, -(w_1.x)) * ((cos(ph) * w_1.w) / max(length(w_1.xy), 0.0001))));
        }
    }
    float2 eddy = (float2((sin(((pos.y * 9.5) + (t * 0.85))) * cos(((pos.x * 7.2) - (t * 0.62)))), (-(cos(((pos.x * 9.1) - (t * 0.78)))) * sin(((pos.y * 7.6) + (t * 0.54))))) * 0.085);
    float2 _e87 = v_2;
    float _e91 = fu.weather.x;
    return ((_e87 * _e91) + eddy);
}

float2 flagWrap(float2 d, float2 world)
{
    return (d - (world * round((d / world))));
}

Flagellum ConstructFlagellum(uint arg0, float arg1, float arg2, float arg3, float2 arg4, uint arg5, uint arg6, uint arg7, uint arg8, uint arg9, uint arg10) {
    Flagellum ret = (Flagellum)0;
    ret.id = arg0;
    ret.time = arg1;
    ret.phase = arg2;
    ret.effort = arg3;
    ret.root = arg4;
    ret.n1_ = arg5;
    ret.n2_ = arg6;
    ret.n3_ = arg7;
    ret.n4_ = arg8;
    ret.n5_ = arg9;
    ret.info = arg10;
    return ret;
}

typedef float2 ret_ZeroValuearray6_float2_[6];
ret_ZeroValuearray6_float2_ ZeroValuearray6_float2_() {
    return (float2[6])0;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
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

typedef uint4 ret_Constructarray3_uint4_[3];
ret_Constructarray3_uint4_ Constructarray3_uint4_(uint4 arg0, uint4 arg1, uint4 arg2) {
    uint4 ret[3] = { arg0, arg1, arg2 };
    return ret;
}

Genome ConstructGenome(uint4 arg0[3], uint4 arg1, float arg2, float arg3, float arg4, float arg5, float arg6, float arg7, float arg8, float arg9, float arg10, float arg11, float arg12, float arg13, float arg14, float arg15, float arg16, float arg17, float arg18, float arg19, float arg20, float arg21, float arg22, float arg23, float arg24, uint arg25, uint arg26, uint arg27, float arg28, uint arg29, float arg30, float arg31, float arg32, float arg33, float4 arg34, float4 arg35) {
    Genome ret = (Genome)0;
    ret.sig = arg0;
    ret.dev = arg1;
    ret.radius = arg2;
    ret.beta = arg3;
    ret.force = arg4;
    ret.drag = arg5;
    ret.metab = arg6;
    ret.lifespan = arg7;
    ret.reproE = arg8;
    ret.share = arg9;
    ret.dGlint = arg10;
    ret.dHusk = arg11;
    ret.dFlesh = arg12;
    ret.mutRate = arg13;
    ret.hue = arg14;
    ret.sat = arg15;
    ret.lum = arg16;
    ret.size = arg17;
    ret.shape = arg18;
    ret.pulse = arg19;
    ret.roleHue = arg20;
    ret.advect = arg21;
    ret.swim = arg22;
    ret.align = arg23;
    ret.photo = arg24;
    ret.col = arg25;
    ret.parent = arg26;
    ret.serial = arg27;
    ret.born = arg28;
    ret.depth = arg29;
    ret.adhesion = arg30;
    ret.calcify = arg31;
    ret.topt = arg32;
    ret.tol = arg33;
    ret.beat = arg34;
    ret.tail = arg35;
    return ret;
}

[numthreads(64, 1, 1)]
void flagellaStep(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    uint i = (uint)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    float2 lungeOff = (float2)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    float dt = (float)0;
    bool local_15 = (bool)0;
    float2 nodes[6] = (float2[6])0;
    float phase = (float)0;
    float effort = (float)0;
    uint k = (uint)0;
    float s = (float)0;
    float prevAng = (float)0;
    uint k_1 = (uint)0;
    float dAng = (float)0;
    uint k_2 = (uint)0;
    bool local_16 = (bool)0;

    const uint2 _e2 = flagCellRange(wg);
    if ((_e2.x >= _e2.y)) {
        return;
    }
    uint4 _e8 = fu.grid;
    float2 world_1 = float2(_e8.xy);
    float now_1 = fu.anim.x;
    uint _e18 = fu.grid.z;
    float rt = asfloat(_e18);
    i = (_e2.x + l);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e902 = i;
            i = (_e902 + 64u);
        }
        loop_init_1 = false;
        uint _e23 = i;
        if ((_e23 < _e2.y)) {
        } else {
            break;
        }
        {
            uint _e27 = i;
            Particle p = ConstructParticle(asfloat(parts.Load2(_e27*40+0)), asfloat(parts.Load2(_e27*40+8)), asuint(parts.Load(_e27*40+16)), asfloat(parts.Load(_e27*40+20)), asfloat(parts.Load(_e27*40+24)), asuint(parts.Load(_e27*40+28)), asuint(parts.Load(_e27*40+32)), asuint(parts.Load(_e27*40+36)));
            if ((p.kind < FIRST_LIFE)) {
                continue;
            }
            float _e37 = asfloat(genomes.Load(144+p.kind*224));
            float _e39 = asfloat(genomes.Load(152+p.kind*224));
            float effSwim = (_e37 * (1.0 - clamp(_e39, 0.0, 1.0)));
            if (!((effSwim <= 0.22))) {
                float _e52 = asfloat(genomes.Load(152+p.kind*224));
                local = (_e52 > 0.55);
            } else {
                local = true;
            }
            bool _e56 = local;
            if (!(_e56)) {
                float _e61 = asfloat(genomes.Load(140+p.kind*224));
                local_1 = (_e61 < 0.35);
            } else {
                local_1 = true;
            }
            bool _e65 = local_1;
            if (_e65) {
                continue;
            }
            uint cause = (p.info & 15u);
            float _e70 = asfloat(genomes.Load(124+p.kind*224));
            const uint _e72 = roleOf(p.info);
            float size = (_e70 * (1.0 - (0.12 * float(_e72))));
            float _e82 = fu.weather.w;
            if (((size * _e82) < 6.5)) {
                continue;
            }
            uint _e87 = i;
            uint4 it = asuint(intent.Load4(_e87*16));
            float _e91 = asfloat(genomes.Load(176+p.kind*224));
            if ((_e91 > 0.15)) {
                if (!((it.z != NONE))) {
                    local_3 = (it.w != NONE);
                } else {
                    local_3 = true;
                }
                bool _e106 = local_3;
                local_2 = _e106;
            } else {
                local_2 = false;
            }
            bool _e108 = local_2;
            if (_e108) {
                continue;
            }
            uint _e111 = asuint(genomes.Load(0+48+p.kind*224));
            if (!((_e111 >= 2147483648u))) {
                Genome _e117 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p.kind*224+0+0)), asuint(genomes.Load4(p.kind*224+0+16)), asuint(genomes.Load4(p.kind*224+0+32))), asuint(genomes.Load4(p.kind*224+48)), asfloat(genomes.Load(p.kind*224+64)), asfloat(genomes.Load(p.kind*224+68)), asfloat(genomes.Load(p.kind*224+72)), asfloat(genomes.Load(p.kind*224+76)), asfloat(genomes.Load(p.kind*224+80)), asfloat(genomes.Load(p.kind*224+84)), asfloat(genomes.Load(p.kind*224+88)), asfloat(genomes.Load(p.kind*224+92)), asfloat(genomes.Load(p.kind*224+96)), asfloat(genomes.Load(p.kind*224+100)), asfloat(genomes.Load(p.kind*224+104)), asfloat(genomes.Load(p.kind*224+108)), asfloat(genomes.Load(p.kind*224+112)), asfloat(genomes.Load(p.kind*224+116)), asfloat(genomes.Load(p.kind*224+120)), asfloat(genomes.Load(p.kind*224+124)), asfloat(genomes.Load(p.kind*224+128)), asfloat(genomes.Load(p.kind*224+132)), asfloat(genomes.Load(p.kind*224+136)), asfloat(genomes.Load(p.kind*224+140)), asfloat(genomes.Load(p.kind*224+144)), asfloat(genomes.Load(p.kind*224+148)), asfloat(genomes.Load(p.kind*224+152)), asuint(genomes.Load(p.kind*224+156)), asuint(genomes.Load(p.kind*224+160)), asuint(genomes.Load(p.kind*224+164)), asfloat(genomes.Load(p.kind*224+168)), asuint(genomes.Load(p.kind*224+172)), asfloat(genomes.Load(p.kind*224+176)), asfloat(genomes.Load(p.kind*224+180)), asfloat(genomes.Load(p.kind*224+184)), asfloat(genomes.Load(p.kind*224+188)), asfloat(genomes.Load4(p.kind*224+192)), asfloat(genomes.Load4(p.kind*224+208)));
                const bool _e119 = tailCell(_e117, p.info);
                local_4 = _e119;
            } else {
                local_4 = true;
            }
            bool _e121 = local_4;
            if (_e121) {
                uint mom = it.z;
                if ((mom < ((NagaBufferLength(parts) - 0) / 40))) {
                    uint _e128 = i;
                    local_5 = (mom != _e128);
                } else {
                    local_5 = false;
                }
                bool _e131 = local_5;
                if (_e131) {
                    uint _e137 = asuint(parts.Load(16+mom*40));
                    local_6 = (_e137 == p.kind);
                } else {
                    local_6 = false;
                }
                bool _e141 = local_6;
                if (_e141) {
                    continue;
                }
            }
            uint _e143 = asuint(genomes.Load(164+p.kind*224));
            const uint _e146 = pcgHash((_e143 ^ 2654435769u));
            float _e148 = asfloat(genomes.Load(128+p.kind*224));
            uint shapeCls = naga_f2u32(clamp(floor(_e148), 0.0, 11.0));
            if (!((shapeCls == 0u))) {
                local_7 = (shapeCls == 2u);
            } else {
                local_7 = true;
            }
            bool _e162 = local_7;
            if (!(_e162)) {
                local_8 = (shapeCls == 3u);
            } else {
                local_8 = true;
            }
            bool amoeboidShape = local_8;
            if (!((naga_mod(_e146, 10u) < 3u))) {
                if (amoeboidShape) {
                    local_10 = (effSwim < 0.85);
                } else {
                    local_10 = false;
                }
                bool _e182 = local_10;
                local_9 = _e182;
            } else {
                local_9 = true;
            }
            bool _e184 = local_9;
            if (_e184) {
                continue;
            }
            const Sway _e186 = flagSwayAt(p.id);
            if ((_e186.id == p.id)) {
                local_11 = ((abs((frac((((rt - _e186.time) / 4096.0) + 0.5)) - 0.5)) * 4096.0) < 0.25);
            } else {
                local_11 = false;
            }
            bool hasSt = local_11;
            uint _e211 = _e186.sleep;
            float sleep = (hasSt ? float2(f16tof32(_e211), f16tof32((_e211) >> 16)).x : float((cause == CYST)));
            if ((sleep > 0.95)) {
                continue;
            }
            float fold = smoothstep(0.0, 0.9, sleep);
            float radius = (0.085 * size);
            const float _e223 = renderHash(p.id);
            float spLen = ((1.1 + (0.85 * (float((_e146 & 65535u)) * 1.5258789e-5))) + (0.32 * min(effSwim, 1.2)));
            float segLen = (((radius * spLen) * 0.2) * (1.0 - (0.85 * fold)));
            uint _e247 = _e186.vel;
            float2 vel = (hasSt ? float2(f16tof32(_e247), f16tof32((_e247) >> 16)) : p.vel);
            const float2 _e250 = dirz(vel);
            uint _e251 = _e186.face;
            const float2 _e253 = dirz(float2(f16tof32(_e251), f16tof32((_e251) >> 16)));
            float2 face = (hasSt ? _e253 : _e250);
            float2 dir = ((dot(face, face) > 1e-6) ? face : float2(cos((_e223 * 6.2831855)), sin((_e223 * 6.2831855))));
            float2 perp = float2(-(dir.y), dir.x);
            uint _e270 = _e186.faceW;
            float _e276 = asfloat(genomes.Load(180+p.kind*224));
            float pace = (((hasSt ? float2(f16tof32(_e270), f16tof32((_e270) >> 16)).y : 0.0) * (1.0 - (0.72 * min(_e276, 1.0)))) * (1.0 - sleep));
            uint _e287 = _e186.bend2_;
            float bend2_ = (hasSt ? float2(f16tof32(_e287), f16tof32((_e287) >> 16)).x : 0.0);
            uint _e294 = _e186.visOff;
            float2 visOff = (hasSt ? float2(f16tof32(_e294), f16tof32((_e294) >> 16)) : (0.0).xx);
            lungeOff = (0.0).xx;
            if (hasSt) {
                uint m = (_e186.actInfo & 15u);
                uint _e303 = _e186.actTime;
                float2 aT = float2(f16tof32(_e303), f16tof32((_e303) >> 16));
                if ((m >= 1u)) {
                    local_12 = (m <= 4u);
                } else {
                    local_12 = false;
                }
                bool _e312 = local_12;
                if (_e312) {
                    local_13 = (aT.y > 0.01);
                } else {
                    local_13 = false;
                }
                bool _e319 = local_13;
                if (_e319) {
                    local_14 = (aT.x < aT.y);
                } else {
                    local_14 = false;
                }
                bool _e326 = local_14;
                if (_e326) {
                    float partR_1 = ((float(((_e186.actInfo >> 12u) & 255u)) / 255.0) * 0.4);
                    const float2 _e346 = flagWrap((_e186.actTarget - p.pos), world_1);
                    const float2 _e347 = actLungeStep(m, clamp((aT.x / aT.y), 0.0, 1.0), _e346, radius, partR_1);
                    lungeOff = _e347;
                }
            }
            uint _e349 = asuint(genomes.Load(164+p.kind*224));
            uint _e353 = asuint(genomes.Load(4+0+0+p.kind*224));
            const float _e355 = renderHash((_e349 ^ _e353));
            float _e361 = asfloat(genomes.Load(144+p.kind*224));
            float aspect = (((0.82 + (_e355 * 0.38)) + (min(_e361, 1.5) * 0.1)) * (1.0 + (0.3 * pace)));
            float2 _e374 = lungeOff;
            float2 cellPos = ((p.pos + visOff) + _e374);
            float2 rootPos = ((cellPos - (dir * ((0.58 * radius) * aspect))) + (perp * ((bend2_ * 0.34) * radius)));
            const uint _e387 = flagSlotOf(p.id, now_1);
            Flagellum was = ConstructFlagellum(asuint(flagella.Load(_e387*48+0)), asfloat(flagella.Load(_e387*48+4)), asfloat(flagella.Load(_e387*48+8)), asfloat(flagella.Load(_e387*48+12)), asfloat(flagella.Load2(_e387*48+16)), asuint(flagella.Load(_e387*48+24)), asuint(flagella.Load(_e387*48+28)), asuint(flagella.Load(_e387*48+32)), asuint(flagella.Load(_e387*48+36)), asuint(flagella.Load(_e387*48+40)), asuint(flagella.Load(_e387*48+44)));
            dt = (now_1 - was.time);
            float _e394 = dt;
            if ((_e394 < 0.0)) {
                float _e397 = dt;
                dt = (_e397 + 4096.0);
            }
            if (!((was.id != p.id))) {
                float _e406 = dt;
                local_15 = (_e406 > 0.45);
            } else {
                local_15 = true;
            }
            bool fresh = local_15;
            nodes = ZeroValuearray6_float2_();
            nodes[0] = (0.0).xx;
            phase = (_e223 * 6.2831855);
            effort = 0.0;
            float speedR = (length(vel) / max(radius, 0.0001));
            float targetEffort = ((smoothstep(0.28, 2.1, speedR) * clamp(effSwim, 0.0, 1.25)) * (1.0 - sleep));
            if (fresh) {
                effort = targetEffort;
                k = 1u;
                uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
                bool loop_init_2 = true;
                while(true) {
                    if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
                    loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
                    if (!loop_init_2) {
                        uint _e461 = k;
                        k = (_e461 + 1u);
                    }
                    loop_init_2 = false;
                    uint _e437 = k;
                    if ((_e437 < 6u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e440 = k;
                        float f = float(_e440);
                        float _e444 = phase;
                        float sway0_ = ((0.16 * sin(((f * 1.15) + _e444))) * (f * 0.2));
                        uint _e452 = k;
                        nodes[min(uint(_e452), 5u)] = ((-(dir) * (f * segLen)) + (perp * (sway0_ * segLen)));
                    }
                }
            } else {
                const float2 _e465 = flagWrap((was.root - rootPos), world_1);
                uint _e467 = was.n1_;
                nodes[1] = (float2(f16tof32(_e467), f16tof32((_e467) >> 16)) + _e465);
                uint _e471 = was.n2_;
                nodes[2] = (float2(f16tof32(_e471), f16tof32((_e471) >> 16)) + _e465);
                uint _e475 = was.n3_;
                nodes[3] = (float2(f16tof32(_e475), f16tof32((_e475) >> 16)) + _e465);
                uint _e479 = was.n4_;
                nodes[4] = (float2(f16tof32(_e479), f16tof32((_e479) >> 16)) + _e465);
                uint _e483 = was.n5_;
                nodes[5] = (float2(f16tof32(_e483), f16tof32((_e483) >> 16)) + _e465);
                float _e487 = dt;
                effort = lerp(was.effort, targetEffort, (1.0 - exp((-(_e487) / 0.14))));
                const float _e507 = renderHash((p.id ^ 739982445u));
                float beatTempo = lerp(0.66, 1.38, (((float(((_e146 >> 8u) & 255u)) / 255.0) * 0.55) + (_e507 * 0.45)));
                float _e515 = dt;
                float _e516 = effort;
                phase = (frac(((was.phase + ((_e515 * (1.4 + (12.5 * _e516))) * beatTempo)) / 6.2831855)) * 6.2831855);
                float _e529 = dt;
                if ((_e529 > 0.0)) {
                    float _e532 = dt;
                    float subs = min(ceil((_e532 * 60.0)), 4.0);
                    float _e538 = dt;
                    float hs = (_e538 / max(subs, 1.0));
                    float waveK = (1.25 + (0.45 * (float(((_e146 >> 16u) & 255u)) / 255.0)));
                    const float _e557 = atan2z(-(dir.y), -(dir.x));
                    const float2 _e558 = flagFlowAt(rootPos, now_1);
                    float2 wakeV = (_e558 - (vel * 0.35));
                    s = 0.0;
                    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
                    bool loop_init_3 = true;
                    while(true) {
                        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                        if (!loop_init_3) {
                            float _e814 = s;
                            s = (_e814 + 1.0);
                        }
                        loop_init_3 = false;
                        float _e564 = s;
                        if ((_e564 < subs)) {
                        } else {
                            break;
                        }
                        {
                            float _e568 = s;
                            float subT = (now_1 - (((subs - 1.0) - _e568) * hs));
                            prevAng = _e557;
                            k_1 = 1u;
                            uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
                            bool loop_init_4 = true;
                            while(true) {
                                if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
                                loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
                                if (!loop_init_4) {
                                    uint _e779 = k_1;
                                    k_1 = (_e779 + 1u);
                                }
                                loop_init_4 = false;
                                uint _e575 = k_1;
                                if ((_e575 < 6u)) {
                                } else {
                                    break;
                                }
                                {
                                    uint _e578 = k_1;
                                    float fk = float(_e578);
                                    float u_2 = (fk * 0.2);
                                    uint _e582 = k_1;
                                    float2 _e584 = nodes[min(uint(_e582), 5u)];
                                    uint _e585 = k_1;
                                    float2 _e589 = nodes[min(uint((_e585 - 1u)), 5u)];
                                    float2 dSeg = (_e584 - _e589);
                                    const float2 _e591 = dirz(dSeg);
                                    float2 norm = float2(-(_e591.y), _e591.x);
                                    uint _e596 = k_1;
                                    float2 _e598 = nodes[min(uint(_e596), 5u)];
                                    float2 nodeWorld = (rootPos + _e598);
                                    float _e629 = effort;
                                    float2 localEddy = (float2(sin(((((nodeWorld.y * 14.0) + (subT * 1.25)) + (_e223 * 6.2831855)) + (fk * 0.85))), cos(((((nodeWorld.x * 14.0) - (subT * 1.15)) + (_e223 * 11.0)) - (fk * 0.75)))) * ((0.28 * radius) * (1.25 - (0.8 * _e629))));
                                    float2 fluidV = (wakeV + localEddy);
                                    float vPar = dot(fluidV, _e591);
                                    float vPerp = dot(fluidV, norm);
                                    float _e646 = effort;
                                    float2 advect = (((_e591 * (vPar * 0.62)) + (norm * (vPerp * 1.25))) * (1.0 - (0.5 * _e646)));
                                    uint _e652 = k_1;
                                    float2 _e654 = nodes[min(uint(_e652), 5u)];
                                    nodes[min(uint(_e652), 5u)] = (_e654 + (advect * hs));
                                    uint _e657 = k_1;
                                    float2 _e659 = nodes[min(uint(_e657), 5u)];
                                    uint _e660 = k_1;
                                    float2 _e664 = nodes[min(uint((_e660 - 1u)), 5u)];
                                    const float2 _e666 = dirz((_e659 - _e664));
                                    const float _e669 = atan2z(_e666.y, _e666.x);
                                    float _e674 = effort;
                                    float waveAmp = ((0.26 + (0.46 * u_2)) * _e674);
                                    float _e677 = phase;
                                    float targetKappa = (waveAmp * sin(((fk * waveK) - _e677)));
                                    float swirlDir = ((frac((_e223 * 13.7)) > 0.5) ? 1.0 : -1.0);
                                    float _e689 = effort;
                                    float restCurl = ((1.0 - _e689) * ((((0.34 * swirlDir) * (0.4 + (0.6 * u_2))) * sin((((subT * (0.75 + (0.45 * _e223))) + (_e223 * 19.0)) + (fk * 0.55)))) + (0.22 * cos((((subT * 0.55) - (fk * 0.9)) + (_e223 * 31.0))))));
                                    float _e725 = prevAng;
                                    float targetAng = (((_e725 + targetKappa) + (restCurl * (1.0 - fold))) + ((fold * 0.85) * swirlDir));
                                    dAng = (targetAng - _e669);
                                    float _e737 = dAng;
                                    float _e738 = dAng;
                                    dAng = (_e737 - (6.2831855 * round((_e738 / 6.2831855))));
                                    float _e745 = effort;
                                    float _e749 = effort;
                                    uint _e753 = k_1;
                                    float stiff = (((_e753 == 1u) ? lerp(4.8, 28.0, _e749) : lerp(2.6, 22.0, _e745)) + (10.0 * fold));
                                    float _e760 = dAng;
                                    float newAng = (_e669 + (_e760 * min(1.0, (stiff * hs))));
                                    uint _e766 = k_1;
                                    uint _e768 = k_1;
                                    float2 _e772 = nodes[min(uint((_e768 - 1u)), 5u)];
                                    nodes[min(uint(_e766), 5u)] = (_e772 + (float2(cos(newAng), sin(newAng)) * segLen));
                                    prevAng = newAng;
                                }
                            }
                            k_2 = 1u;
                            uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
                            bool loop_init_5 = true;
                            while(true) {
                                if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
                                loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
                                if (!loop_init_5) {
                                    uint _e812 = k_2;
                                    k_2 = (_e812 + 1u);
                                }
                                loop_init_5 = false;
                                uint _e783 = k_2;
                                if ((_e783 < 6u)) {
                                } else {
                                    break;
                                }
                                {
                                    uint _e786 = k_2;
                                    float2 _e788 = nodes[min(uint(_e786), 5u)];
                                    uint _e789 = k_2;
                                    float2 _e793 = nodes[min(uint((_e789 - 1u)), 5u)];
                                    float2 d_1 = (_e788 - _e793);
                                    float dl = length(d_1);
                                    float2 dirSeg = ((dl > 1e-6) ? (d_1 / (dl).xx) : -(dir));
                                    uint _e802 = k_2;
                                    uint _e804 = k_2;
                                    float2 _e808 = nodes[min(uint((_e804 - 1u)), 5u)];
                                    nodes[min(uint(_e802), 5u)] = (_e808 + (dirSeg * segLen));
                                }
                            }
                        }
                    }
                }
            }
            float _e820 = phase;
            float _e821 = effort;
            float2 _e823 = nodes[1];
            float2 _e826 = nodes[2];
            float2 _e829 = nodes[3];
            float2 _e832 = nodes[4];
            float2 _e835 = nodes[5];
            float2 _e837 = float2(segLen, _e223);
            {
                Flagellum _value4 = ConstructFlagellum(p.id, now_1, _e820, _e821, rootPos, (f32tof16(_e823[0]) | f32tof16(_e823[1]) << 16), (f32tof16(_e826[0]) | f32tof16(_e826[1]) << 16), (f32tof16(_e829[0]) | f32tof16(_e829[1]) << 16), (f32tof16(_e832[0]) | f32tof16(_e832[1]) << 16), (f32tof16(_e835[0]) | f32tof16(_e835[1]) << 16), (f32tof16(_e837[0]) | f32tof16(_e837[1]) << 16));
                flagella.Store(_e387*48+0, asuint(_value4.id));
                flagella.Store(_e387*48+4, asuint(_value4.time));
                flagella.Store(_e387*48+8, asuint(_value4.phase));
                flagella.Store(_e387*48+12, asuint(_value4.effort));
                flagella.Store2(_e387*48+16, asuint(_value4.root));
                flagella.Store(_e387*48+24, asuint(_value4.n1_));
                flagella.Store(_e387*48+28, asuint(_value4.n2_));
                flagella.Store(_e387*48+32, asuint(_value4.n3_));
                flagella.Store(_e387*48+36, asuint(_value4.n4_));
                flagella.Store(_e387*48+40, asuint(_value4.n5_));
                flagella.Store(_e387*48+44, asuint(_value4.info));
            }
            if ((naga_mod(_e146, 7u) < 2u)) {
                local_16 = (effSwim > 0.48);
            } else {
                local_16 = false;
            }
            bool twin = local_16;
            float _e854 = asfloat(genomes.Load(140+p.kind*224));
            float visGain = ((smoothstep(0.22, 0.65, effSwim) * smoothstep(0.35, 0.55, _e854)) * (1.0 - smoothstep(0.7, 0.95, sleep)));
            float2 _e866 = float2(radius, visGain);
            uint _e868 = i;
            uint4 baseRec = uint4(_e387, p.col, (f32tof16(_e866[0]) | f32tof16(_e866[1]) << 16), _e868);
            if (twin) {
                uint _e873; flagArgs.InterlockedAdd(4, 2u, _e873);
                if (((_e873 + 1u) < 16384u)) {
                    uint _e881 = i;
                    flagList.Store4(_e873*16, asuint(uint4(baseRec.xyz, (_e881 | 1073741824u))));
                    uint _e890 = i;
                    flagList.Store4((_e873 + 1u)*16, asuint(uint4(baseRec.xyz, (_e890 | 2147483648u))));
                }
            } else {
                uint _e897; flagArgs.InterlockedAdd(4, 1u, _e897);
                if ((_e897 < 16384u)) {
                    flagList.Store4(_e897*16, asuint(baseRec));
                }
            }
        }
    }
    return;
}
