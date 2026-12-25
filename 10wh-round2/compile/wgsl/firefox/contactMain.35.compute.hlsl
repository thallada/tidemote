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

struct Hand {
    float4 lamp;
    float4 stage;
    float4 rod;
    float4 cut;
    float4 more;
    uint4 ids;
    float4 suck;
    float4 needle;
    float4 wake;
    float4 eddies[20];
};

struct Sim {
    float2 world;
    uint2 grid;
    uint count;
    uint frame;
    float dt;
    float time;
    float season;
    float abio;
    uint seed;
    float maxSpeed;
    uint seedKinds;
    float pSilt;
    float wph0_;
    float pHusk;
    float ambient;
    float wph1_;
    float wph2_;
    float wph3_;
    float4 waves[4];
    float4 tide[4];
    float4 tidePh;
    float4 rock;
    uint tick;
    uint ticks;
    float tbg;
    uint maxScan;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    Hand hand;
    float4 watch;
    uint4 watchEv;
    float4 edgePh;
    uint4 wraps;
};

struct Lite {
    float2 pos;
    uint kr;
    uint col;
    uint vel;
    uint s0_;
    uint s1_;
    uint pad;
};

static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint TEAR_FAST = 24u;
static const uint LIFE_WG = 128u;
static const uint LIVE_AT = 524289u;
static const uint JELLY_WALL = 65536u;
static const uint JELLY_PIERCE = 131072u;
static const uint JELLY_HOLE = 524288u;
static const uint JELLY_PAD = 3u;
static const uint BW = 9u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer sortedLite : register(u3);
RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer bondsNow : register(u15);

float sqr(float x_1)
{
    return (x_1 * x_1);
}

float2 dirz(float2 v)
{
    return ((dot(v, v) > 1e-20) ? normalize(v) : float2(1.0, 0.0));
}

float tearSecs(uint c_1, float frac_)
{
    return ((c_1 < TEAR_FAST) ? ((float(c_1) + frac_) / 8.0) : (3.0 + (((float(c_1) - 24.0) + frac_) / 2.0)));
}

uint genOf(uint info)
{
    return ((info >> 16u) & 255u);
}

uint pcg(uint v_1)
{
    uint s_2 = ((v_1 * 747796405u) + 2891336453u);
    uint w = (((s_2 >> ((s_2 >> 28u) + 4u)) ^ s_2) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(inout uint s_1)
{
    uint _e1 = s_1;
    const uint _e2 = pcg(_e1);
    s_1 = _e2;
    uint _e3 = s_1;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float2 wallNear(float2 u, float2 v_2)
{
    float2 e_1 = (v_2 - u);
    return (u + (e_1 * clamp((-(dot(u, e_1)) / max(dot(e_1, e_1), 1e-12)), 0.0, 1.0)));
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int naga_div(int lhs, int rhs) {
    return lhs / (((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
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

Lite ConstructLite(float2 arg0, uint arg1, uint arg2, uint arg3, uint arg4, uint arg5, uint arg6) {
    Lite ret = (Lite)0;
    ret.pos = arg0;
    ret.kr = arg1;
    ret.col = arg2;
    ret.vel = arg3;
    ret.s0_ = arg4;
    ret.s1_ = arg5;
    ret.pad = arg6;
    return ret;
}

[numthreads(128, 1, 1)]
void contactMain(uint3 gid : SV_DispatchThreadID)
{
    bool local = (bool)0;
    uint wallA = NONE;
    uint wallB = NONE;
    float3 pullAt = (0.0).xxx;
    float4 holeAt = (0.0).xxxx;
    float holeN = 0.0;
    uint mask = 0u;
    float dens = 0.0;
    uint total = 0u;
    int c9_ = int(0);
    uint s = (uint)0;
    float2 push = (0.0).xx;
    float holdShare = (float)0;
    float2 hold = (0.0).xx;
    float holdN = 0.0;
    float2 touchV = (0.0).xx;
    float touchN = 0.0;
    float pushK = 0.0;
    int c9_1 = int(0);
    float e = (float)0;
    float2 d = (float2)0;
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
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    float3 top = (0.0).xxx;
    float2 against = (0.0).xx;
    float wTouch = 1.0;
    float segTouch = 1.0;
    float2 wVel = (0.0).xx;
    float2 endA = (0.0).xx;
    float2 endB = (0.0).xx;
    uint2 kinds = uint2(4294967294u, 4294967293u);
    uint k = 0u;
    float2 nr = (float2)0;
    float r = (float)0;
    float touchQ = (float)0;
    float2 qvel = (float2)0;
    float2 d_1 = (float2)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    float2 b = (float2)0;
    float2 c = (float2)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool kept = (bool)0;
    uint x = (uint)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    float2 vel = (float2)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;

    uint i = asuint(livingList.Load(gid.x*4));
    if ((i == NONE)) {
        return;
    }
    Particle p = ConstructParticle(asfloat(sortedFull.Load2(i*40+0)), asfloat(sortedFull.Load2(i*40+8)), asuint(sortedFull.Load(i*40+16)), asfloat(sortedFull.Load(i*40+20)), asfloat(sortedFull.Load(i*40+24)), asuint(sortedFull.Load(i*40+28)), asuint(sortedFull.Load(i*40+32)), asuint(sortedFull.Load(i*40+36)));
    uint myPad = asuint(sortedLite.Load(28+i*32));
    float myR = asfloat(myPad);
    bool spill = ((myPad & JELLY_PAD) == JELLY_PAD);
    uint myJ = (spill ? 0u : ((myPad & JELLY_PAD) << 16u));
    if (!((myJ == JELLY_WALL))) {
        local = spill;
    } else {
        local = true;
    }
    bool pulls = local;
    float pullR = (spill ? 0.8 : 0.25);
    float myHull = ((myJ == JELLY_WALL) ? (myR + 0.035) : myR);
    float wallReach = ((myJ == JELLY_WALL) ? 0.25 : 0.035);
    float wallFar = (spill ? 0.8 : ((myJ == 0u) ? 0.285 : wallReach));
    uint _e66 = sim.grid.x;
    int gw = int(_e66);
    uint _e71 = sim.grid.y;
    int gh = int(_e71);
    float2 world = sim.world;
    int2 cc = clamp(naga_f2i32(floor(p.pos)), (int(0)).xx, int2(asint(asuint(gw) - asuint(int(1))), asint(asuint(gh) - asuint(int(1)))));
    float2 inCell = (p.pos - float2(cc));
    float reach = (1.25 * (myHull + 0.14));
    float2 mid = ((p.pos - float2(cc)) - (0.5).xx);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            int _e232 = c9_;
            c9_ = asint(asuint(_e232) + asuint(int(1)));
        }
        loop_init = false;
        int _e108 = c9_;
        if ((_e108 < int(9))) {
        } else {
            break;
        }
        {
            int _e113 = c9_;
            int _e119 = c9_;
            float2 tent = max((0.0).xx, ((1.0).xx - abs((float2(float(asint(asuint(naga_mod(_e113, int(3))) - asuint(int(1)))), float(asint(asuint(naga_div(_e119, int(3))) - asuint(int(1))))) - mid))));
            int _e133 = c9_;
            int _e143 = c9_;
            uint cd = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e133, int(3))))) - asuint(int(1)))) + asuint(gh)), gh)) * asuint(gw))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e143, int(3))))) - asuint(int(1)))) + asuint(gw)), gw))));
            float _e153 = dens;
            uint _e158 = asuint(cellStart.Load((LIVE_AT + cd)*4));
            dens = (_e153 + ((float(_e158) * tent.x) * tent.y));
            int _e165 = c9_;
            int _e171 = c9_;
            float2 o = float2(float(asint(asuint(naga_mod(_e165, int(3))) - asuint(int(1)))), float(asint(asuint(naga_div(_e171, int(3))) - asuint(int(1)))));
            float2 gap = max((0.0).xx, ((o != (0.0).xx) ? ((o > (0.0).xx) ? ((1.0).xx - inCell) : inCell) : (0.0).xx));
            if ((dot(gap, gap) < (reach * reach))) {
                int _e198 = c9_;
                int _e208 = c9_;
                uint c_2 = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e198, int(3))))) - asuint(int(1)))) + asuint(gh)), gh)) * asuint(gw))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e208, int(3))))) - asuint(int(1)))) + asuint(gw)), gw))));
                uint _e218 = mask;
                int _e220 = c9_;
                mask = (_e218 | (1u << uint(_e220)));
                uint _e224 = total;
                uint _e229 = asuint(cellStart.Load((LIVE_AT + c_2)*4));
                total = (_e224 + _e229);
            }
        }
    }
    float _e234 = dens;
    uint _e237 = total;
    uint _e244 = sim.maxScan;
    float cs = max(1.0, (max((_e234 * 2.5), (float(_e237) / 3.0)) / ((128.0 * float(_e244)) / 112.0)));
    uint _e256 = sim.frame;
    uint _e261 = sim.seed;
    const uint _e263 = pcg(((_e256 * 2246822519u) + _e261));
    const uint _e265 = pcg((p.id ^ _e263));
    s = _e265;
    float _e272 = sim.dt;
    holdShare = (1.0 - pow(0.7, (_e272 * 60.0)));
    uint _e282 = sim.ticks;
    if ((_e282 > 1u)) {
        Genome g = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p.kind*224+0+0)), asuint(genomes.Load4(p.kind*224+0+16)), asuint(genomes.Load4(p.kind*224+0+32))), asuint(genomes.Load4(p.kind*224+48)), asfloat(genomes.Load(p.kind*224+64)), asfloat(genomes.Load(p.kind*224+68)), asfloat(genomes.Load(p.kind*224+72)), asfloat(genomes.Load(p.kind*224+76)), asfloat(genomes.Load(p.kind*224+80)), asfloat(genomes.Load(p.kind*224+84)), asfloat(genomes.Load(p.kind*224+88)), asfloat(genomes.Load(p.kind*224+92)), asfloat(genomes.Load(p.kind*224+96)), asfloat(genomes.Load(p.kind*224+100)), asfloat(genomes.Load(p.kind*224+104)), asfloat(genomes.Load(p.kind*224+108)), asfloat(genomes.Load(p.kind*224+112)), asfloat(genomes.Load(p.kind*224+116)), asfloat(genomes.Load(p.kind*224+120)), asfloat(genomes.Load(p.kind*224+124)), asfloat(genomes.Load(p.kind*224+128)), asfloat(genomes.Load(p.kind*224+132)), asfloat(genomes.Load(p.kind*224+136)), asfloat(genomes.Load(p.kind*224+140)), asfloat(genomes.Load(p.kind*224+144)), asfloat(genomes.Load(p.kind*224+148)), asfloat(genomes.Load(p.kind*224+152)), asuint(genomes.Load(p.kind*224+156)), asuint(genomes.Load(p.kind*224+160)), asuint(genomes.Load(p.kind*224+164)), asfloat(genomes.Load(p.kind*224+168)), asuint(genomes.Load(p.kind*224+172)), asfloat(genomes.Load(p.kind*224+176)), asfloat(genomes.Load(p.kind*224+180)), asfloat(genomes.Load(p.kind*224+184)), asfloat(genomes.Load(p.kind*224+188)), asfloat(genomes.Load4(p.kind*224+192)), asfloat(genomes.Load4(p.kind*224+208)));
        float anchored = smoothstep(0.35, 0.1, g.advect);
        if ((anchored > 0.0)) {
            float fr = pow(0.5, (0.016666668 / (g.drag * lerp(1.0, 0.1, anchored))));
            uint _e306 = sim.ticks;
            float m = float(_e306);
            float decay = ((fr * (1.0 - pow(fr, m))) / max((1.0 - fr), 1e-6));
            float _e317 = holdShare;
            holdShare = lerp(_e317, (((1.0 - pow((1.0 - (0.3 * fr)), m)) * m) / max(decay, 0.001)), anchored);
        }
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e631 = c9_1;
            c9_1 = asint(asuint(_e631) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e344 = c9_1;
        if ((_e344 < int(9))) {
        } else {
            break;
        }
        {
            uint _e347 = mask;
            int _e349 = c9_1;
            if (((_e347 & (1u << uint(_e349))) == 0u)) {
                continue;
            }
            int _e356 = c9_1;
            int _e366 = c9_1;
            uint c_3 = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e356, int(3))))) - asuint(int(1)))) + asuint(gh)), gh)) * asuint(gw))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e366, int(3))))) - asuint(int(1)))) + asuint(gw)), gw))));
            uint start = asuint(cellStart.Load(c_3*4));
            uint _e383 = asuint(cellStart.Load((LIVE_AT + c_3)*4));
            float lv = float(_e383);
            const float _e385 = rnd(s);
            e = ((cs > 1.0) ? (_e385 * cs) : 0.0);
            uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
            bool loop_init_2 = true;
            while(true) {
                if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
                loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
                if (!loop_init_2) {
                    float _e628 = e;
                    e = (_e628 + cs);
                }
                loop_init_2 = false;
                float _e392 = e;
                if ((_e392 < lv)) {
                } else {
                    break;
                }
                {
                    float _e394 = e;
                    uint j = (start + naga_f2u32(_e394));
                    if ((j == i)) {
                        continue;
                    }
                    Lite q = ConstructLite(asfloat(sortedLite.Load2(j*32+0)), asuint(sortedLite.Load(j*32+8)), asuint(sortedLite.Load(j*32+12)), asuint(sortedLite.Load(j*32+16)), asuint(sortedLite.Load(j*32+20)), asuint(sortedLite.Load(j*32+24)), asuint(sortedLite.Load(j*32+28)));
                    float2 qpos = q.pos;
                    d = (qpos - p.pos);
                    float2 _e405 = d;
                    float2 _e406 = d;
                    d = (_e405 - (world * round((_e406 / world))));
                    float2 _e411 = d;
                    float2 _e412 = d;
                    float r2_ = dot(_e411, _e412);
                    float qR = asfloat(q.pad);
                    float far = ((myHull + qR) + (((q.pad & 1u) != 0u) ? wallFar : 0.0));
                    if (!((r2_ >= ((1.5625 * far) * far)))) {
                        local_1 = (r2_ < 1e-12);
                    } else {
                        local_1 = true;
                    }
                    bool _e435 = local_1;
                    if (_e435) {
                        continue;
                    }
                    uint qJ = ((q.pad & JELLY_PAD) << 16u);
                    if (((myJ | qJ) != 0u)) {
                        local_2 = ((q.kr & 1023u) != p.kind);
                    } else {
                        local_2 = false;
                    }
                    bool strange = local_2;
                    if (strange) {
                        local_3 = (qJ != JELLY_PIERCE);
                    } else {
                        local_3 = false;
                    }
                    bool _e458 = local_3;
                    if (strange) {
                        local_4 = (qJ == JELLY_WALL);
                    } else {
                        local_4 = false;
                    }
                    bool _e466 = local_4;
                    if (_e466) {
                        local_5 = (myJ != JELLY_PIERCE);
                    } else {
                        local_5 = false;
                    }
                    bool _e472 = local_5;
                    float touchQ_1 = (((_e458 ? myHull : myR) + qR) + (_e472 ? 0.035 : 0.0));
                    if (strange) {
                        local_6 = (myJ == 0u);
                    } else {
                        local_6 = false;
                    }
                    bool _e482 = local_6;
                    if (_e482) {
                        local_7 = (qJ == JELLY_WALL);
                    } else {
                        local_7 = false;
                    }
                    bool _e488 = local_7;
                    if (_e488) {
                        uint w_1 = ((min(naga_f2u32((r2_ * 1000.0)), 511u) << 23u) | j);
                        uint _e497 = wallB;
                        uint _e498 = wallA;
                        wallB = min(_e497, max(_e498, w_1));
                        uint _e501 = wallA;
                        wallA = min(_e501, w_1);
                        continue;
                    }
                    if (pulls) {
                        local_8 = ((qJ & JELLY_WALL) != 0u);
                    } else {
                        local_8 = false;
                    }
                    bool _e510 = local_8;
                    if (_e510) {
                        local_9 = !(strange);
                    } else {
                        local_9 = false;
                    }
                    bool _e515 = local_9;
                    if (_e515) {
                        const float _e520 = sqr(((myR + qR) + pullR));
                        local_10 = (r2_ < _e520);
                    } else {
                        local_10 = false;
                    }
                    bool _e523 = local_10;
                    if (_e523) {
                        float3 _e524 = pullAt;
                        float2 _e525 = d;
                        pullAt = (_e524 + float3(_e525, 1.0));
                    }
                    if (spill) {
                        local_11 = ((q.kr & JELLY_HOLE) != 0u);
                    } else {
                        local_11 = false;
                    }
                    bool _e537 = local_11;
                    if (_e537) {
                        local_12 = ((q.kr & 1023u) == p.kind);
                    } else {
                        local_12 = false;
                    }
                    bool _e546 = local_12;
                    if (_e546) {
                        float4 _e547 = holeAt;
                        float2 _e548 = d;
                        uint _e549 = q.vel;
                        holeAt = (_e547 + float4(_e548, float2(f16tof32(_e549), f16tof32((_e549) >> 16))));
                        float _e553 = holeN;
                        holeN = (_e553 + 1.0);
                    }
                    if ((r2_ >= ((1.5625 * touchQ_1) * touchQ_1))) {
                        continue;
                    }
                    uint _e560 = q.vel;
                    float2 qvel_1 = float2(f16tof32(_e560), f16tof32((_e560) >> 16));
                    float r_1 = sqrt(r2_);
                    float2 _e563 = d;
                    float2 n = (_e563 / (r_1).xx);
                    float touch = (0.85 * touchQ_1);
                    if ((r_1 < touch)) {
                        float2 _e569 = push;
                        push = (_e569 - (n * ((cs * (touch - r_1)) / touch)));
                        float apartV = dot((qvel_1 - p.vel), n);
                        float _e578 = holdShare;
                        float _e583 = sim.dt;
                        float want = (((_e578 * (touch - r_1)) / _e583) - apartV);
                        float2 _e586 = hold;
                        uint _e593 = sim.ticks;
                        if ((_e593 > 1u)) {
                            uint _e600 = sim.ticks;
                            local_13 = (_e600 < 4u);
                        } else {
                            local_13 = false;
                        }
                        bool _e604 = local_13;
                        hold = (_e586 - (n * ((0.5 * cs) * ((want > 0.0) ? (want + (_e604 ? (0.5 * apartV) : 0.0)) : 0.0))));
                        float _e615 = holdN;
                        holdN = (_e615 + cs);
                        float _e617 = pushK;
                        pushK = (_e617 + (cs / touch));
                    }
                    if ((r_1 < (1.25 * touchQ_1))) {
                        float2 _e623 = touchV;
                        touchV = (_e623 + (qvel_1 * cs));
                        float _e626 = touchN;
                        touchN = (_e626 + cs);
                    }
                }
            }
        }
    }
    if (spill) {
        float3 _e635 = pullAt;
        float _e638 = pullAt.z;
        float _e644 = pullAt.z;
        float2 mid_1 = ((_e644 > 0.0) ? (_e635.xy / (max(_e638, 1.0)).xx) : (0.0).xx);
        const uint _e649 = genOf(p.info);
        const float _e651 = tearSecs(_e649, 0.0);
        float sk = (1.0 - smoothstep(0.3, 2.5, _e651));
        float surge = (1.0 + (4.0 * sk));
        float ease = clamp((1.0 - (length(p.vel) / (0.4 + (0.6 * sk)))), 0.0, 1.0);
        float edge = clamp(((length(mid_1) * 3.5714285) - 0.25), 0.0, 1.0);
        uint _e684 = asuint(sortedLite.Load(8+i*32));
        if (((_e684 & JELLY_HOLE) == 0u)) {
            float _e691 = holeN;
            local_14 = (_e691 > 0.0);
        } else {
            local_14 = false;
        }
        bool _e695 = local_14;
        if (_e695) {
            float4 _e696 = holeAt;
            float _e698 = holeN;
            float2 h = (_e696.xy / (_e698).xx);
            float4 _e701 = holeAt;
            float _e703 = holeN;
            float2 hv = (_e701.zw / (_e703).xx);
            const float2 _e707 = dirz((h + hv));
            const float2 _e708 = dirz(mid_1);
            if ((sk > 0.0)) {
                local_15 = (length(h) < 0.4);
            } else {
                local_15 = false;
            }
            bool _e718 = local_15;
            float2 dir = (_e718 ? -(_e708) : _e707);
            float2 _e720 = push;
            push = (_e720 + (dir * ((((0.25 * surge) * max((1.0 - edge), sk)) * max(min(1.0, (length(hv) * 10.0)), sk)) * ease)));
        }
    } else {
        float _e738 = pullAt.z;
        if ((_e738 > 0.0)) {
            float3 _e741 = pullAt;
            float _e744 = pullAt.z;
            float2 mid_2 = (_e741.xy / (_e744).xx);
            float2 _e747 = push;
            push = (_e747 + (mid_2 * (0.32 * min(1.0, (0.25 / max(length(mid_2), 1e-6))))));
        }
    }
    uint _e759 = wallA;
    if ((_e759 != NONE)) {
        uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
        bool loop_init_3 = true;
        while(true) {
            if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
            loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
            if (!loop_init_3) {
                uint _e1203 = k;
                k = (_e1203 + 1u);
            }
            loop_init_3 = false;
            uint _e787 = k;
            if ((_e787 < 3u)) {
            } else {
                break;
            }
            {
                nr = (0.0).xx;
                r = 0.0;
                float _e795 = segTouch;
                touchQ = _e795;
                float2 _e797 = wVel;
                qvel = _e797;
                uint _e799 = k;
                if ((_e799 < 2u)) {
                    uint _e802 = wallB;
                    uint _e803 = wallA;
                    uint _e804 = k;
                    uint wj = ((_e804 == 0u) ? _e803 : _e802);
                    if ((wj == NONE)) {
                        break;
                    }
                    uint j_1 = (wj & 8388607u);
                    Lite q_1 = ConstructLite(asfloat(sortedLite.Load2(j_1*32+0)), asuint(sortedLite.Load(j_1*32+8)), asuint(sortedLite.Load(j_1*32+12)), asuint(sortedLite.Load(j_1*32+16)), asuint(sortedLite.Load(j_1*32+20)), asuint(sortedLite.Load(j_1*32+24)), asuint(sortedLite.Load(j_1*32+28)));
                    d_1 = (q_1.pos - p.pos);
                    float2 _e819 = d_1;
                    float2 _e820 = d_1;
                    d_1 = (_e819 - (world * round((_e820 / world))));
                    uint _e825 = k;
                    if ((_e825 == 0u)) {
                        float2 _e828 = d_1;
                        endA = _e828;
                        kinds.x = (q_1.kr & 1023u);
                    } else {
                        float2 _e833 = d_1;
                        endB = _e833;
                        kinds.y = (q_1.kr & 1023u);
                    }
                    uint _e838 = q_1.vel;
                    qvel = float2(f16tof32(_e838), f16tof32((_e838) >> 16));
                    touchQ = ((asfloat(q_1.pad) + 0.035) + myR);
                    uint _e845 = k;
                    if ((_e845 == 0u)) {
                        float _e848 = touchQ;
                        segTouch = _e848;
                    }
                    uint pb = asuint(bondsNow.Load((j_1 * BW)*4));
                    uint pc = asuint(bondsNow.Load(((j_1 * BW) + 1u)*4));
                    float2 _e861 = d_1;
                    nr = _e861;
                    if (!((pb == i))) {
                        local_16 = (pc == i);
                    } else {
                        local_16 = true;
                    }
                    bool _e868 = local_16;
                    if (!(_e868)) {
                        uint _e876 = asuint(bondsNow.Load((i * BW)*4));
                        local_17 = (_e876 == j_1);
                    } else {
                        local_17 = true;
                    }
                    bool _e879 = local_17;
                    if (!(_e879)) {
                        uint _e889 = asuint(bondsNow.Load(((i * BW) + 1u)*4));
                        local_18 = (_e889 == j_1);
                    } else {
                        local_18 = true;
                    }
                    bool _e892 = local_18;
                    if (_e892) {
                        float2 _e893 = d_1;
                        r = length(_e893);
                        float _e895 = touchQ;
                        touchQ = (_e895 * 0.85);
                        uint _e899 = kinds.x;
                        uint _e904 = kinds.y;
                        uint _e906 = k;
                        kinds = ((_e906 == 0u) ? uint2(4294967294u, _e904) : uint2(_e899, 4294967293u));
                    } else {
                        float2 _e910 = d_1;
                        b = _e910;
                        float2 _e912 = d_1;
                        c = _e912;
                        if ((pb != NONE)) {
                            Lite w_2 = ConstructLite(asfloat(sortedLite.Load2(pb*32+0)), asuint(sortedLite.Load(pb*32+8)), asuint(sortedLite.Load(pb*32+12)), asuint(sortedLite.Load(pb*32+16)), asuint(sortedLite.Load(pb*32+20)), asuint(sortedLite.Load(pb*32+24)), asuint(sortedLite.Load(pb*32+28)));
                            if (((w_2.pad & JELLY_PAD) == 1u)) {
                                b = (w_2.pos - p.pos);
                                float2 _e927 = b;
                                float2 _e928 = b;
                                b = (_e927 - (world * round((_e928 / world))));
                            }
                        }
                        if ((pc != NONE)) {
                            Lite w_3 = ConstructLite(asfloat(sortedLite.Load2(pc*32+0)), asuint(sortedLite.Load(pc*32+8)), asuint(sortedLite.Load(pc*32+12)), asuint(sortedLite.Load(pc*32+16)), asuint(sortedLite.Load(pc*32+20)), asuint(sortedLite.Load(pc*32+24)), asuint(sortedLite.Load(pc*32+28)));
                            if (((w_3.pad & JELLY_PAD) == 1u)) {
                                c = (w_3.pos - p.pos);
                                float2 _e946 = c;
                                float2 _e947 = c;
                                c = (_e946 - (world * round((_e947 / world))));
                            }
                        }
                        float2 _e952 = d_1;
                        float2 _e953 = b;
                        const float2 _e954 = wallNear(_e952, _e953);
                        nr = _e954;
                        float2 _e955 = b;
                        float2 _e956 = c;
                        const float2 _e957 = wallNear(_e955, _e956);
                        float2 _e958 = c;
                        float2 _e959 = d_1;
                        const float2 _e960 = wallNear(_e958, _e959);
                        float2 _e962 = nr;
                        float2 _e963 = nr;
                        if ((dot(_e957, _e957) < dot(_e962, _e963))) {
                            nr = _e957;
                        }
                        float2 _e967 = nr;
                        float2 _e968 = nr;
                        if ((dot(_e960, _e960) < dot(_e967, _e968))) {
                            nr = _e960;
                        }
                        float _e972 = b.x;
                        float _e974 = d_1.x;
                        float _e977 = d_1.y;
                        float _e980 = b.y;
                        float _e982 = d_1.y;
                        float _e985 = d_1.x;
                        float s0_ = (((_e972 - _e974) * _e977) - ((_e980 - _e982) * _e985));
                        float _e989 = c.x;
                        float _e991 = b.x;
                        float _e994 = b.y;
                        float _e997 = c.y;
                        float _e999 = b.y;
                        float _e1002 = b.x;
                        float s1_ = (((_e989 - _e991) * _e994) - ((_e997 - _e999) * _e1002));
                        float _e1006 = d_1.x;
                        float _e1008 = c.x;
                        float _e1011 = c.y;
                        float _e1014 = d_1.y;
                        float _e1016 = c.y;
                        float _e1019 = c.x;
                        float s2_ = (((_e1006 - _e1008) * _e1011) - ((_e1014 - _e1016) * _e1019));
                        if ((s0_ > 0.0)) {
                            local_19 = (s1_ > 0.0);
                        } else {
                            local_19 = false;
                        }
                        bool _e1029 = local_19;
                        if (_e1029) {
                            local_20 = (s2_ > 0.0);
                        } else {
                            local_20 = false;
                        }
                        bool _e1035 = local_20;
                        if (!(_e1035)) {
                            if ((s0_ < 0.0)) {
                                local_22 = (s1_ < 0.0);
                            } else {
                                local_22 = false;
                            }
                            bool _e1046 = local_22;
                            if (_e1046) {
                                local_23 = (s2_ < 0.0);
                            } else {
                                local_23 = false;
                            }
                            bool _e1052 = local_23;
                            local_21 = _e1052;
                        } else {
                            local_21 = true;
                        }
                        bool within = local_21;
                        float2 _e1055 = nr;
                        r = (within ? 0.0 : length(_e1055));
                        float2 _e1059 = nr;
                        float2 _e1060 = d_1;
                        float2 _e1061 = b;
                        float2 _e1063 = c;
                        nr = (within ? (((_e1060 + _e1061) + _e1063) / (3.0).xx) : _e1059);
                    }
                } else {
                    float2 _e1069 = endB;
                    float2 _e1070 = endA;
                    float2 ab = (_e1069 - _e1070);
                    uint _e1073 = kinds.x;
                    uint _e1075 = kinds.y;
                    if (!((_e1073 != _e1075))) {
                        local_24 = (dot(ab, ab) >= 0.275625);
                    } else {
                        local_24 = true;
                    }
                    bool _e1084 = local_24;
                    if (_e1084) {
                        break;
                    }
                    uint _e1085 = wallA;
                    uint ja = (_e1085 & 8388607u);
                    uint _e1088 = wallB;
                    uint jb = (_e1088 & 8388607u);
                    kept = false;
                    x = 0u;
                    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
                    bool loop_init_4 = true;
                    while(true) {
                        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
                        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
                        if (!loop_init_4) {
                            uint _e1156 = x;
                            x = (_e1156 + 1u);
                        }
                        loop_init_4 = false;
                        uint _e1095 = x;
                        uint _e1102 = asuint(bondsNow.Load(((ja * BW) + 2u)*4));
                        if ((_e1095 < min(_e1102, 2u))) {
                        } else {
                            break;
                        }
                        {
                            uint _e1111 = x;
                            uint c_4 = asuint(bondsNow.Load((((ja * BW) + 3u) + _e1111)*4));
                            bool _e1115 = kept;
                            if (!(_e1115)) {
                                uint _e1125 = asuint(bondsNow.Load(((jb * BW) + 3u)*4));
                                local_25 = (c_4 == _e1125);
                            } else {
                                local_25 = true;
                            }
                            bool _e1128 = local_25;
                            if (!(_e1128)) {
                                uint _e1138 = asuint(bondsNow.Load(((jb * BW) + 2u)*4));
                                if ((_e1138 > 1u)) {
                                    uint _e1149 = asuint(bondsNow.Load(((jb * BW) + 4u)*4));
                                    local_27 = (c_4 == _e1149);
                                } else {
                                    local_27 = false;
                                }
                                bool _e1152 = local_27;
                                local_26 = _e1152;
                            } else {
                                local_26 = true;
                            }
                            bool _e1154 = local_26;
                            kept = _e1154;
                        }
                    }
                    bool _e1158 = kept;
                    if (!(_e1158)) {
                        break;
                    }
                    float2 _e1160 = endA;
                    float2 _e1161 = endB;
                    const float2 _e1162 = wallNear(_e1160, _e1161);
                    nr = _e1162;
                    float2 _e1163 = nr;
                    r = length(_e1163);
                }
                float _e1165 = touchQ;
                float _e1166 = r;
                float _e1168 = touchQ;
                float over = min(((_e1165 - _e1166) / _e1168), 0.3);
                if ((over <= 0.0)) {
                    continue;
                }
                float2 _e1174 = nr;
                const float2 _e1175 = dirz(_e1174);
                float _e1177 = top.z;
                if ((over > _e1177)) {
                    float3 _e1179 = top;
                    if ((dot(_e1175, _e1179.xy) < 0.0)) {
                        float2 _e1184 = against;
                        float3 _e1185 = top;
                        float _e1188 = top.z;
                        against = (_e1184 + (_e1185.xy * _e1188));
                    }
                    top = float3(_e1175, over);
                    float _e1192 = touchQ;
                    wTouch = _e1192;
                    float2 _e1193 = qvel;
                    wVel = _e1193;
                } else {
                    float3 _e1194 = top;
                    if ((dot(_e1175, _e1194.xy) < 0.0)) {
                        float2 _e1199 = against;
                        against = (_e1199 + (_e1175 * over));
                    }
                }
            }
        }
        float _e1206 = top.z;
        if ((_e1206 > 0.0)) {
            float3 _e1209 = top;
            float _e1212 = top.z;
            float2 _e1214 = against;
            float2 net = ((_e1209.xy * _e1212) + _e1214);
            float2 _e1216 = push;
            push = (_e1216 - (net * 2.0));
            const float2 _e1220 = dirz(net);
            float2 _e1221 = wVel;
            float apartV_1 = dot((_e1221 - p.vel), _e1220);
            float2 _e1225 = hold;
            hold = (_e1225 - (_e1220 * (0.5 * ((dot(net, net) > 0.0001) ? max(0.0, -(apartV_1)) : 0.0))));
            float _e1238 = holdN;
            holdN = (_e1238 + 1.0);
            float _e1241 = pushK;
            float _e1242 = wTouch;
            pushK = (_e1241 + (2.0 / _e1242));
            float2 _e1246 = touchV;
            float2 _e1247 = wVel;
            touchV = (_e1246 + _e1247);
            float _e1249 = touchN;
            touchN = (_e1249 + 1.0);
        }
    }
    vel = p.vel;
    float _e1254 = touchN;
    if ((_e1254 > 0.0)) {
        float2 _e1257 = touchV;
        float _e1258 = touchN;
        float2 vT = (_e1257 / (_e1258).xx);
        float _e1261 = touchN;
        float a = clamp((0.33333334 * min(1.0, (_e1261 / 4.0))), 0.0, 1.0);
        uint _e1273 = sim.ticks;
        if ((_e1273 > 1u)) {
            float _e1276 = touchN;
            float n_1 = max(_e1276, 1.0);
            float2 _e1279 = vel;
            float2 c_5 = ((_e1279 + (vT * n_1)) / ((1.0 + n_1)).xx);
            float2 _e1286 = vel;
            float _e1302 = sim.dt;
            vel = (c_5 + ((_e1286 - vT) * ((n_1 / (1.0 + n_1)) * pow(max(0.0, (1.0 - (a * (1.0 + (1.0 / n_1))))), (_e1302 * 60.0)))));
        } else {
            float2 _e1309 = vel;
            float _e1314 = sim.dt;
            vel = lerp(_e1309, vT, (1.0 - pow((1.0 - a), (_e1314 * 60.0))));
        }
    }
    uint _e1323 = sim.ticks;
    if ((_e1323 > 1u)) {
        float _e1328 = holdN;
        local_28 = (_e1328 > 0.0);
    } else {
        local_28 = false;
    }
    bool _e1332 = local_28;
    if (_e1332) {
        float _e1335 = touchN;
        local_29 = (_e1335 > 0.0);
    } else {
        local_29 = false;
    }
    bool _e1339 = local_29;
    if (_e1339) {
        float2 _e1340 = touchV;
        float _e1341 = touchN;
        float2 vT_1 = (_e1340 / (_e1341).xx);
        float _e1344 = holdN;
        float n_2 = max(_e1344, 1.0);
        float _e1347 = pushK;
        float kk = ((30.0 * _e1347) * (1.0 + (1.0 / n_2)));
        float2 _e1355 = vel;
        float2 c_6 = ((_e1355 + (vT_1 * n_2)) / ((1.0 + n_2)).xx);
        float2 _e1362 = vel;
        float2 _e1364 = push;
        float _e1367 = sim.dt;
        float _e1381 = sim.dt;
        float _e1385 = sim.dt;
        float2 u_1 = (((_e1362 - vT_1) + (_e1364 * ((30.0 * _e1367) * (1.0 + (1.0 / n_2))))) / ((1.0 + (((0.25 * kk) * _e1381) * _e1385))).xx);
        vel = (c_6 + (u_1 * (n_2 / (1.0 + n_2))));
    } else {
        float2 _e1396 = vel;
        float2 _e1397 = push;
        float _e1400 = sim.dt;
        vel = (_e1396 + (_e1397 * (30.0 * _e1400)));
    }
    float _e1405 = holdN;
    if ((_e1405 > 0.0)) {
        float2 _e1408 = vel;
        float2 _e1409 = hold;
        float _e1410 = holdN;
        vel = (_e1408 + (_e1409 / (max(1.0, (0.5 * _e1410))).xx));
    }
    float2 _e1421 = vel;
    sortedFull.Store2(8+i*40, asuint(_e1421));
    return;
}
