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

struct Thermal {
    float perf;
    float stress;
    float x;
    bool torpid;
};

struct NoteU {
    float2 corner;
    float2 size;
    float2 world;
    uint count;
    uint cap;
    float keep;
    uint p0_;
    float level;
    uint p2_;
    float4 grid;
};

static const uint FIRST_LIFE = 5u;
static const uint HUSK = 2u;
static const uint LITTER = 32768u;
static const uint NONE = 4294967295u;

cbuffer nu : register(b0) { NoteU nu; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
RWByteAddressBuffer nout : register(u3);
ByteAddressBuffer heatField : register(t4);
ByteAddressBuffer intent : register(t5);

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float thermoOf(Genome g)
{
    return (float((g.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_1, float t, float specBonus, float torporAt, float flat, float warm)
{
    float x_1 = ((t - g_1.topt) / max(g_1.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_1.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y = ((x_1 > 0.0) ? (max((x_1 - flat), 0.0) / warm) : min((x_1 + flat), 0.0));
    bool torpid_1 = (x_1 < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid_1 ? 0.0 : (peak * exp((-(y) * y)))), smoothstep(0.3, 0.9, abs(x_1)), x_1, torpid_1);
    return thermal;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float blockAt(uint base, float2 p)
{
    float2 _e4 = nu.world;
    int2 g_2 = naga_f2i32(_e4);
    float2 u = (p - (0.5).xx);
    int2 i = naga_f2i32(floor(u));
    float2 t_1 = (u - floor(u));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_2.x)) + asuint(g_2.x)), g_2.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_2.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_2.y)) + asuint(g_2.y)), g_2.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_2.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_2.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_2.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_1.x), lerp(_e59, _e64, t_1.x), t_1.y);
}

float waterTempAt(float2 p_1)
{
    const float _e2 = blockAt(0u, p_1);
    return _e2;
}

float iceAt(float2 p_2)
{
    const float _e2 = blockAt(1572864u, p_2);
    return _e2;
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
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

[numthreads(256, 1, 1)]
void noteMain(uint3 gid : SV_DispatchThreadID)
{
    float2 at = (float2)0;
    float2 q = (float2)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    float2 d = (float2)0;
    bool local_2 = (bool)0;
    float fed = (float)0;
    float x = 0.0;
    bool torpid = false;
    uint2 partners = (4294967295u).xx;
    bool local_3 = (bool)0;
    uint b = 0u;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;

    uint i_1 = gid.x;
    if ((i_1 < 256u)) {
        float4 _e6 = nu.grid;
        float _e11 = nu.grid.z;
        at = (_e6.xy + (_e11 * (float2(float(naga_mod(i_1, 16u)), float(naga_div(i_1, 16u))) + (0.5).xx)));
        float2 _e25 = at;
        float2 _e28 = nu.world;
        float2 _e29 = at;
        float2 _e32 = nu.world;
        at = (_e25 - (_e28 * floor((_e29 / _e32))));
        float2 _e41 = at;
        const float _e42 = waterTempAt(_e41);
        { uint dummy = 0; nout.InterlockedExchange((4u + i_1)*4, asuint(_e42), dummy); }
        float2 _e48 = at;
        const float _e49 = iceAt(_e48);
        { uint dummy_1 = 0; nout.InterlockedExchange((260u + i_1)*4, asuint(_e49), dummy_1); }
    }
    uint _e53 = nu.count;
    if ((i_1 >= _e53)) {
        return;
    }
    Particle p_3 = ConstructParticle(asfloat(parts.Load2(i_1*40+0)), asfloat(parts.Load2(i_1*40+8)), asuint(parts.Load(i_1*40+16)), asfloat(parts.Load(i_1*40+20)), asfloat(parts.Load(i_1*40+24)), asuint(parts.Load(i_1*40+28)), asuint(parts.Load(i_1*40+32)), asuint(parts.Load(i_1*40+36)));
    if ((p_3.kind == 3u)) {
        float4 _e64 = nu.grid;
        float _e70 = nu.grid.z;
        q = ((p_3.pos - _e64.xy) / (_e70).xx);
        float2 _e74 = q;
        float2 _e77 = nu.world;
        float _e81 = nu.grid.z;
        float2 _e84 = q;
        float2 _e87 = nu.world;
        float _e91 = nu.grid.z;
        q = (_e74 - ((_e77 / (_e81).xx) * floor((_e84 / (_e87 / (_e91).xx)))));
        float _e99 = q.x;
        if ((_e99 < 16.0)) {
            float _e105 = q.y;
            local = (_e105 < 16.0);
        } else {
            local = false;
        }
        bool _e109 = local;
        if (_e109) {
            float _e113 = q.y;
            float _e119 = q.x;
            uint _e124; nout.InterlockedAdd(((516u + (naga_f2u32(_e113) * 16u)) + naga_f2u32(_e119))*4, 1u, _e124);
        }
        return;
    }
    if ((p_3.kind < FIRST_LIFE)) {
        local_1 = (p_3.kind != HUSK);
    } else {
        local_1 = false;
    }
    bool _e134 = local_1;
    if (_e134) {
        return;
    }
    float2 _e138 = nu.corner;
    d = (p_3.pos - _e138);
    float2 _e141 = d;
    float2 _e144 = nu.world;
    float2 _e145 = d;
    float2 _e148 = nu.world;
    d = (_e141 - (_e144 * floor((_e145 / _e148))));
    float _e154 = d.x;
    float _e158 = nu.size.x;
    if (!((_e154 >= _e158))) {
        float _e164 = d.y;
        float _e168 = nu.size.y;
        local_2 = (_e164 >= _e168);
    } else {
        local_2 = true;
    }
    bool _e171 = local_2;
    if (_e171) {
        return;
    }
    uint _e175; nout.InterlockedAdd(0, 1u, _e175);
    const uint _e177 = pcgHash(p_3.id);
    float _e185 = nu.keep;
    if (((float((_e177 >> 8u)) / 16777216.0) >= _e185)) {
        return;
    }
    uint _e190; nout.InterlockedAdd(4, 1u, _e190);
    uint _e193 = nu.cap;
    if ((_e190 >= _e193)) {
        return;
    }
    uint _e198; nout.InterlockedAdd(8, 1u, _e198);
    bool life = (p_3.kind >= FIRST_LIFE);
    fed = max(p_3.energy, 0.0);
    if (life) {
        Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_3.kind*224+0+0)), asuint(genomes.Load4(p_3.kind*224+0+16)), asuint(genomes.Load4(p_3.kind*224+0+32))), asuint(genomes.Load4(p_3.kind*224+48)), asfloat(genomes.Load(p_3.kind*224+64)), asfloat(genomes.Load(p_3.kind*224+68)), asfloat(genomes.Load(p_3.kind*224+72)), asfloat(genomes.Load(p_3.kind*224+76)), asfloat(genomes.Load(p_3.kind*224+80)), asfloat(genomes.Load(p_3.kind*224+84)), asfloat(genomes.Load(p_3.kind*224+88)), asfloat(genomes.Load(p_3.kind*224+92)), asfloat(genomes.Load(p_3.kind*224+96)), asfloat(genomes.Load(p_3.kind*224+100)), asfloat(genomes.Load(p_3.kind*224+104)), asfloat(genomes.Load(p_3.kind*224+108)), asfloat(genomes.Load(p_3.kind*224+112)), asfloat(genomes.Load(p_3.kind*224+116)), asfloat(genomes.Load(p_3.kind*224+120)), asfloat(genomes.Load(p_3.kind*224+124)), asfloat(genomes.Load(p_3.kind*224+128)), asfloat(genomes.Load(p_3.kind*224+132)), asfloat(genomes.Load(p_3.kind*224+136)), asfloat(genomes.Load(p_3.kind*224+140)), asfloat(genomes.Load(p_3.kind*224+144)), asfloat(genomes.Load(p_3.kind*224+148)), asfloat(genomes.Load(p_3.kind*224+152)), asuint(genomes.Load(p_3.kind*224+156)), asuint(genomes.Load(p_3.kind*224+160)), asuint(genomes.Load(p_3.kind*224+164)), asfloat(genomes.Load(p_3.kind*224+168)), asuint(genomes.Load(p_3.kind*224+172)), asfloat(genomes.Load(p_3.kind*224+176)), asfloat(genomes.Load(p_3.kind*224+180)), asfloat(genomes.Load(p_3.kind*224+184)), asfloat(genomes.Load(p_3.kind*224+188)), asfloat(genomes.Load4(p_3.kind*224+192)), asfloat(genomes.Load4(p_3.kind*224+208)));
        uint4 it = asuint(intent.Load4(i_1*16));
        const float _e221 = waterTempAt(p_3.pos);
        const float _e222 = thermoOf(g_3);
        if ((it.w != NONE)) {
            local_3 = (it.w != it.z);
        } else {
            local_3 = false;
        }
        bool _e238 = local_3;
        const Thermal _e251 = thermalState(g_3, (_e221 + ((4.0 * _e222) * (1.0 + (0.5 * (float((it.z != NONE)) + float(_e238)))))), 0.25, 1.25, 0.5, 0.6);
        float _e252 = fed;
        fed = (_e252 / max(g_3.reproE, 0.01));
        x = _e251.x;
        torpid = _e251.torpid;
        uint2 loop_bound = uint2(4294967295u, 4294967295u);
        bool loop_init = true;
        while(true) {
            if (all(loop_bound == uint2(0u, 0u))) { break; }
            loop_bound -= uint2(loop_bound.y == 0u, 1u);
            if (!loop_init) {
                uint _e292 = b;
                b = (_e292 + 1u);
            }
            loop_init = false;
            uint _e261 = b;
            if ((_e261 < 2u)) {
            } else {
                break;
            }
            {
                uint _e266 = b;
                uint j = asuint(intent.Load((_e266 + 2u)*4+i_1*16));
                uint _e273 = nu.count;
                if ((j < _e273)) {
                    uint _e280 = asuint(parts.Load(16+j*40));
                    local_4 = (_e280 == p_3.kind);
                } else {
                    local_4 = false;
                }
                bool _e284 = local_4;
                if (_e284) {
                    uint _e285 = b;
                    uint _e290 = asuint(parts.Load(28+j*40));
                    partners[min(uint(_e285), 1u)] = _e290;
                }
            }
        }
    }
    uint o = (772u + (_e190 * 8u));
    { uint dummy_2 = 0; nout.InterlockedExchange(o*4, p_3.id, dummy_2); }
    { uint dummy_3 = 0; nout.InterlockedExchange((o + 1u)*4, asuint(p_3.pos.x), dummy_3); }
    { uint dummy_4 = 0; nout.InterlockedExchange((o + 2u)*4, asuint(p_3.pos.y), dummy_4); }
    float _e317 = nu.level;
    if ((_e317 < 1.0)) {
        float _e324 = nu.level;
        const float _e327 = blockAt(524288u, p_3.pos);
        local_5 = ((_e324 - _e327) < 0.0);
    } else {
        local_5 = false;
    }
    bool dry = local_5;
    bool _e373 = torpid;
    { uint dummy_5 = 0; nout.InterlockedExchange((o + 3u)*4, ((((((((p_3.kind & 1023u) | ((p_3.info & 15u) << 10u)) | (((p_3.info >> 4u) & 3u) << 14u)) | (((p_3.info >> 6u) & 1023u) << 16u)) | (((p_3.info & LITTER) != 0u) ? 67108864u : 0u)) | (_e373 ? 134217728u : 0u)) | (dry ? 268435456u : 0u)) | (((p_3.info >> 25u) & 7u) << 29u)), dummy_5); }
    float2 _e392 = p_3.vel;
    { uint dummy_6 = 0; nout.InterlockedExchange((o + 4u)*4, (f32tof16(_e392[0]) | f32tof16(_e392[1]) << 16), dummy_6); }
    float _e398 = fed;
    float _e401 = x;
    float2 _e405 = float2(min(_e398, 60000.0), clamp(_e401, -60000.0, 60000.0));
    { uint dummy_7 = 0; nout.InterlockedExchange((o + 5u)*4, (f32tof16(_e405[0]) | f32tof16(_e405[1]) << 16), dummy_7); }
    uint _e412 = partners.x;
    { uint dummy_8 = 0; nout.InterlockedExchange((o + 6u)*4, _e412, dummy_8); }
    uint _e418 = partners.y;
    { uint dummy_9 = 0; nout.InterlockedExchange((o + 7u)*4, _e418, dummy_9); }
    return;
}
