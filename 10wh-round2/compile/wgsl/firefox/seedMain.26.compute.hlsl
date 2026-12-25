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

static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint CYST = 14u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint NONE = 4294967295u;
static const uint META_ENERGY = 2128u;
static const bool HEAT_ON = true;
static const uint FRAMBOID_COL = 4285772748u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);

float3 naga_mod(float3 lhs, float3 rhs) {
    return lhs - rhs * trunc(lhs / rhs);
}

float3 hsl2rgb(float h, float s_1, float l)
{
    float3 k_1 = naga_mod((float3(0.0, 8.0, 4.0) + ((h * 12.0)).xxx), (12.0).xxx);
    float a_1 = (s_1 * min(l, (1.0 - l)));
    return ((l).xxx - (a_1 * clamp(min((k_1 - (3.0).xxx), ((9.0).xxx - k_1)), (-1.0).xxx, (1.0).xxx)));
}

float3 roleColor(Genome g, uint r)
{
    const float3 _e18 = hsl2rgb(frac(((g.hue + (float(r) * g.roleHue)) + 1.0)), g.sat, (g.lum * (1.0 - (0.08 * float(r)))));
    return _e18;
}

uint pcg(uint v)
{
    uint s_6 = ((v * 747796405u) + 2891336453u);
    uint w = (((s_6 >> ((s_6 >> 28u) + 4u)) ^ s_6) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(inout uint s_2)
{
    uint _e1 = s_2;
    const uint _e2 = pcg(_e1);
    s_2 = _e2;
    uint _e3 = s_2;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float gauss(inout uint s_3)
{
    const float _e1 = rnd(s_3);
    const float _e2 = rnd(s_3);
    const float _e4 = rnd(s_3);
    return ((((_e1 + _e2) + _e4) - 1.5) * 2.0);
}

float2 wrapPos(float2 p)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p - (_e3 * floor((p / _e6))));
}

uint dietGuild(Genome g_1)
{
    if ((g_1.photo > 0.55)) {
        return 0u;
    }
    float m = max(g_1.dFlesh, max(g_1.dHusk, g_1.dGlint));
    if ((g_1.dFlesh >= m)) {
        return 2u;
    }
    if ((g_1.dHusk >= m)) {
        return 3u;
    }
    return 1u;
}

uint sampleRole(Genome g_2, uint r_1, inout uint s_4)
{
    uint _e4 = g_2.dev[min(uint(r_1), 3u)];
    float3 row = (float4(_e4 & 0xFF, _e4 >> 8 & 0xFF, _e4 >> 16 & 0xFF, _e4 >> 24) / 255.0).xyz;
    const float _e7 = rnd(s_4);
    float u = (_e7 * max(((row.x + row.y) + row.z), 0.001));
    if ((u < row.x)) {
        return 0u;
    }
    if ((u < (row.x + row.y))) {
        return 1u;
    }
    return 2u;
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

float rockGrad(float2 c, float2 f, float2 cells, uint seed, uint salt)
{
    uint2 m_1 = naga_f2u32((c - (cells * floor((c / cells)))));
    const uint _e18 = pcg((((m_1.x * 7919u) + (m_1.y * 104729u)) + salt));
    const uint _e20 = pcg((seed ^ _e18));
    float h_1 = (float((_e20 >> 8u)) / 16777216.0);
    return (dot(((float2(h_1, frac((h_1 * 37.17))) * 2.0) - (1.0).xx), f) * 1.3);
}

float rockNoise(float2 p_1, float size, uint seed_1, uint salt_1)
{
    float2 _e8 = sim.world;
    float2 cells_1 = max((1.0).xx, round((_e8 / (size).xx)));
    float2 _e15 = sim.world;
    float2 q = ((p_1 / _e15) * cells_1);
    float2 c_2 = floor(q);
    float2 f_1 = (q - c_2);
    float2 w_1 = (((f_1 * f_1) * f_1) * ((f_1 * ((f_1 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e32 = rockGrad(c_2, f_1, cells_1, seed_1, salt_1);
    const float _e41 = rockGrad((c_2 + float2(1.0, 0.0)), (f_1 - float2(1.0, 0.0)), cells_1, seed_1, salt_1);
    const float _e52 = rockGrad((c_2 + float2(0.0, 1.0)), (f_1 - float2(0.0, 1.0)), cells_1, seed_1, salt_1);
    const float _e61 = rockGrad((c_2 + float2(1.0, 1.0)), (f_1 - float2(1.0, 1.0)), cells_1, seed_1, salt_1);
    float n = lerp(lerp(_e32, _e41, w_1.x), lerp(_e52, _e61, w_1.x), w_1.y);
    return clamp((0.5 + (0.9 * n)), 0.0, 1.0);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float rockChance(float2 p_2)
{
    float field = -9.0;
    uint b = 0u;
    uint s_5 = (uint)0;
    float2 c_1 = (float2)0;
    float a = (float)0;
    uint k = (uint)0;
    float2 d = (float2)0;

    float R = sim.rock.y;
    uint _e9 = sim.seed;
    const float _e11 = rockNoise(p_2, (1.6 * R), _e9, 1u);
    uint _e16 = sim.seed;
    const float _e18 = rockNoise(p_2, (1.6 * R), _e16, 2u);
    float2 w_2 = (p_2 + (((float2(_e11, _e18) - (0.5).xx) * 2.2) * R));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e120 = b;
            b = (_e120 + 1u);
        }
        loop_init = false;
        uint _e31 = b;
        float _e35 = sim.rock.x;
        if ((_e31 < naga_f2u32(_e35))) {
        } else {
            break;
        }
        {
            uint _e40 = sim.seed;
            uint _e41 = b;
            const uint _e46 = pcg(((_e41 * 7919u) + 17u));
            const uint _e48 = pcg((_e40 ^ _e46));
            s_5 = _e48;
            const float _e50 = rnd(s_5);
            const float _e51 = rnd(s_5);
            float2 _e55 = sim.world;
            c_1 = (float2(_e50, _e51) * _e55);
            const float _e58 = rnd(s_5);
            a = (_e58 * 6.2831855);
            const float _e62 = rnd(s_5);
            float r0_ = (R * (0.5 + _e62));
            k = 0u;
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    uint _e117 = k;
                    k = (_e117 + 1u);
                }
                loop_init_1 = false;
                uint _e68 = k;
                if ((_e68 < 5u)) {
                } else {
                    break;
                }
                {
                    const float _e71 = rnd(s_5);
                    float r_2 = (r0_ * (0.6 + (0.6 * _e71)));
                    float2 _e77 = c_1;
                    d = (w_2 - _e77);
                    float2 _e80 = d;
                    float2 _e83 = sim.world;
                    float2 _e84 = d;
                    float2 _e87 = sim.world;
                    d = (_e80 - (_e83 * round((_e84 / _e87))));
                    float _e92 = field;
                    float2 _e93 = d;
                    field = max(_e92, (1.0 - (length(_e93) / r_2)));
                    float _e99 = a;
                    const float _e100 = rnd(s_5);
                    a = (_e99 + ((_e100 - 0.5) * 1.6));
                    float2 _e106 = c_1;
                    float _e107 = a;
                    float _e109 = a;
                    c_1 = (_e106 + ((float2(cos(_e107), sin(_e109)) * r_2) * 1.3));
                }
            }
        }
    }
    float _e122 = field;
    uint _e127 = sim.seed;
    const float _e129 = rockNoise(p_2, (0.6 * R), _e127, 3u);
    uint _e142 = sim.seed;
    const float _e144 = rockNoise(p_2, (0.45 * R), _e142, 4u);
    return (smoothstep(-0.4, 0.15, (_e122 + (0.65 * (_e129 - 0.5)))) * (0.55 + (0.45 * smoothstep(0.3, 0.7, _e144))));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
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

[numthreads(256, 1, 1)]
void seedMain(uint3 gid : SV_DispatchThreadID)
{
    uint s = (uint)0;
    float2 pos = (float2)0;
    uint kind = SILT;
    float e = 0.0;
    uint col = 0u;
    float age = 0.0;
    uint info = 0u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;

    uint i = gid.x;
    uint _e4 = sim.count;
    if ((i >= _e4)) {
        return;
    }
    uint _e8 = sim.seed;
    const uint _e9 = pcg(_e8);
    const uint _e11 = pcg((i ^ _e9));
    s = _e11;
    const float _e13 = rnd(s);
    const float _e14 = rnd(s);
    float2 _e18 = sim.world;
    pos = (float2(_e13, _e14) * _e18);
    const float _e21 = rnd(s);
    float _e34 = sim.pSilt;
    if ((_e21 < _e34)) {
    } else {
        float _e38 = sim.pSilt;
        float _e41 = sim.pHusk;
        if ((_e21 < (_e38 + _e41))) {
            kind = HUSK;
            const float _e45 = rnd(s);
            e = (0.2 + (0.3 * _e45));
            float4 _e54 = float4(0.5, 0.35, 0.25, 1.0);
            col = (uint(round(clamp(_e54[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e54[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e54[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e54[3], 0.0, 1.0) * 255.0)) << 24);
        } else {
            const float _e56 = rnd(s);
            uint c_3 = min(naga_f2u32((_e56 * 48.0)), 47u);
            const float _e62 = rnd(s);
            uint m_2 = min(naga_f2u32((_e62 * 6.0)), 5u);
            uint _e71 = sim.seed;
            const uint _e79 = pcg((((c_3 * 7919u) + (m_2 * 104729u)) + 3u));
            const uint _e81 = pcg((_e71 ^ _e79));
            uint _e84 = sim.seedKinds;
            kind = (FIRST_LIFE + naga_mod(_e81, _e84));
            uint _e89 = sim.seed;
            const uint _e94 = pcg(((c_3 * 977u) + 5u));
            const uint _e96 = pcg((_e89 ^ _e94));
            float2 _e109 = sim.world;
            const float _e111 = gauss(s);
            const float _e112 = gauss(s);
            const float2 _e117 = wrapPos((((float2(float((_e96 & 65535u)), float((_e96 >> 16u))) / (65536.0).xx) * _e109) + (float2(_e111, _e112) * 3.0)));
            pos = _e117;
            uint _e119 = kind;
            Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e119*224+0+0)), asuint(genomes.Load4(_e119*224+0+16)), asuint(genomes.Load4(_e119*224+0+32))), asuint(genomes.Load4(_e119*224+48)), asfloat(genomes.Load(_e119*224+64)), asfloat(genomes.Load(_e119*224+68)), asfloat(genomes.Load(_e119*224+72)), asfloat(genomes.Load(_e119*224+76)), asfloat(genomes.Load(_e119*224+80)), asfloat(genomes.Load(_e119*224+84)), asfloat(genomes.Load(_e119*224+88)), asfloat(genomes.Load(_e119*224+92)), asfloat(genomes.Load(_e119*224+96)), asfloat(genomes.Load(_e119*224+100)), asfloat(genomes.Load(_e119*224+104)), asfloat(genomes.Load(_e119*224+108)), asfloat(genomes.Load(_e119*224+112)), asfloat(genomes.Load(_e119*224+116)), asfloat(genomes.Load(_e119*224+120)), asfloat(genomes.Load(_e119*224+124)), asfloat(genomes.Load(_e119*224+128)), asfloat(genomes.Load(_e119*224+132)), asfloat(genomes.Load(_e119*224+136)), asfloat(genomes.Load(_e119*224+140)), asfloat(genomes.Load(_e119*224+144)), asfloat(genomes.Load(_e119*224+148)), asfloat(genomes.Load(_e119*224+152)), asuint(genomes.Load(_e119*224+156)), asuint(genomes.Load(_e119*224+160)), asuint(genomes.Load(_e119*224+164)), asfloat(genomes.Load(_e119*224+168)), asuint(genomes.Load(_e119*224+172)), asfloat(genomes.Load(_e119*224+176)), asfloat(genomes.Load(_e119*224+180)), asfloat(genomes.Load(_e119*224+184)), asfloat(genomes.Load(_e119*224+188)), asfloat(genomes.Load4(_e119*224+192)), asfloat(genomes.Load4(_e119*224+208)));
            const float _e122 = rnd(s);
            e = (0.4 + (0.6 * _e122));
            const uint _e128 = sampleRole(g_3, 0u, s);
            const uint _e129 = sampleRole(g_3, _e128, s);
            const float3 _e130 = roleColor(g_3, _e129);
            float4 _e132 = float4(_e130, 1.0);
            col = (uint(round(clamp(_e132[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e132[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e132[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e132[3], 0.0, 1.0) * 255.0)) << 24);
            const float _e134 = rnd(s);
            age = ((_e134 * g_3.lifespan) * 0.6);
            info = (_e129 << 4u);
            const uint _e141 = dietGuild(g_3);
            if ((_e141 == 2u)) {
                const float _e144 = rnd(s);
                float wait = (_e144 * 300.0);
                uint _e147 = info;
                info = (_e147 | CYST);
                age = -(wait);
                float _e151 = e;
                e = (_e151 + (0.002 * wait));
            }
        }
    }
    uint _e155 = kind;
    if ((_e155 == SILT)) {
        float _e163 = sim.rock.x;
        local = (_e163 > 0.0);
    } else {
        local = false;
    }
    bool _e167 = local;
    if (_e167) {
        const float _e170 = rnd(s);
        float2 _e171 = pos;
        const float _e172 = rockChance(_e171);
        local_1 = (_e170 < _e172);
    } else {
        local_1 = false;
    }
    bool _e175 = local_1;
    if (_e175) {
        kind = STONE;
        const float _e177 = rnd(s);
        e = (3000.0 * (0.5 + _e177));
        float4 _e186 = float4(0.46, 0.42, 0.38, 1.0);
        col = (uint(round(clamp(_e186[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e186[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e186[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e186[3], 0.0, 1.0) * 255.0)) << 24);
    } else {
        uint _e188 = kind;
        if ((_e188 == SILT)) {
            local_2 = HEAT_ON;
        } else {
            local_2 = false;
        }
        bool _e195 = local_2;
        if (_e195) {
            const float _e198 = rnd(s);
            local_3 = (_e198 < 0.02);
        } else {
            local_3 = false;
        }
        bool _e202 = local_3;
        if (_e202) {
            uint _e207 = sim.seed;
            float _e209 = pos.x;
            float _e216 = pos.y;
            const uint _e223 = pcg(((naga_f2u32((_e209 / 5.0)) * 7919u) + (naga_f2u32((_e216 / 5.0)) * 104729u)));
            const uint _e225 = pcg((_e207 ^ _e223));
            local_4 = ((float((_e225 >> 8u)) / 16777216.0) < 0.25);
        } else {
            local_4 = false;
        }
        bool _e234 = local_4;
        if (_e234) {
            kind = FRAMBOID;
            const float _e236 = rnd(s);
            e = (300.0 * (0.2 + _e236));
            col = FRAMBOID_COL;
            uint _e245; ledger.InterlockedAdd(8744, 1u, _e245);
        }
    }
    float2 _e248 = pos;
    uint _e251 = kind;
    float _e252 = e;
    float _e253 = age;
    uint _e254 = col;
    uint _e255 = info;
    {
        Particle _value2 = ConstructParticle(_e248, (0.0).xx, _e251, _e252, _e253, i, _e254, _e255);
        parts.Store2(i*40+0, asuint(_value2.pos));
        parts.Store2(i*40+8, asuint(_value2.vel));
        parts.Store(i*40+16, asuint(_value2.kind));
        parts.Store(i*40+20, asuint(_value2.energy));
        parts.Store(i*40+24, asuint(_value2.age));
        parts.Store(i*40+28, asuint(_value2.id));
        parts.Store(i*40+32, asuint(_value2.col));
        parts.Store(i*40+36, asuint(_value2.info));
    }
    intent.Store4(i*16, asuint(uint4(0u, 0u, 4294967295u, 4294967295u)));
    return;
}
