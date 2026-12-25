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

struct SurveyU {
    uint2 grid;
    uint2 tiles;
    uint tile;
    float now;
    float window;
    float adhMin;
    float slack;
    int _end_pad_0;
};

static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;

cbuffer su : register(b0) { SurveyU su; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer cellStart : register(t3);
RWByteAddressBuffer sout : register(u4);

float clockDiff(float a, float b)
{
    float d = (a - b);
    return (d - (32768.0 * round((d / 32768.0))));
}

bool eventIn(Particle p, uint code, float window, float slack)
{
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;

    if ((code == 3u)) {
        if (!((p.kind == HUSK))) {
            local_8 = (p.kind == SILT);
        } else {
            local_8 = true;
        }
        bool _e18 = local_8;
        local_7 = _e18;
    } else {
        local_7 = false;
    }
    bool _e20 = local_7;
    bool early = ((p.kind >= FIRST_LIFE) ? (code == 9u) : _e20);
    return (p.age < (window + (early ? slack : -(slack))));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint2 naga_div(uint2 lhs, uint2 rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

typedef uint ret_ZeroValuearray10_uint_[10];
ret_ZeroValuearray10_uint_ ZeroValuearray10_uint_() {
    return (uint[10])0;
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
void surveyMain(uint3 gid : SV_DispatchThreadID)
{
    uint n[10] = ZeroValuearray10_uint_();
    uint mask = 0u;
    uint i = (uint)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    uint k = 0u;

    uint c = gid.x;
    uint _e5 = su.grid.x;
    uint _e9 = su.grid.y;
    if ((c >= (_e5 * _e9))) {
        return;
    }
    uint _e18 = asuint(cellStart.Load(c*4));
    i = _e18;
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e163 = i;
            i = (_e163 + 1u);
        }
        loop_init = false;
        uint _e20 = i;
        uint _e25 = asuint(cellStart.Load((c + 1u)*4));
        if ((_e20 < _e25)) {
        } else {
            break;
        }
        {
            uint _e28 = i;
            Particle p_1 = ConstructParticle(asfloat(parts.Load2(_e28*40+0)), asfloat(parts.Load2(_e28*40+8)), asuint(parts.Load(_e28*40+16)), asfloat(parts.Load(_e28*40+20)), asfloat(parts.Load(_e28*40+24)), asuint(parts.Load(_e28*40+28)), asuint(parts.Load(_e28*40+32)), asuint(parts.Load(_e28*40+36)));
            uint code_1 = (p_1.info & 15u);
            float _e36 = su.window;
            float _e39 = su.slack;
            const bool _e40 = eventIn(p_1, code_1, _e36, _e39);
            if ((p_1.kind >= FIRST_LIFE)) {
                Genome g = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_1.kind*224+0+0)), asuint(genomes.Load4(p_1.kind*224+0+16)), asuint(genomes.Load4(p_1.kind*224+0+32))), asuint(genomes.Load4(p_1.kind*224+48)), asfloat(genomes.Load(p_1.kind*224+64)), asfloat(genomes.Load(p_1.kind*224+68)), asfloat(genomes.Load(p_1.kind*224+72)), asfloat(genomes.Load(p_1.kind*224+76)), asfloat(genomes.Load(p_1.kind*224+80)), asfloat(genomes.Load(p_1.kind*224+84)), asfloat(genomes.Load(p_1.kind*224+88)), asfloat(genomes.Load(p_1.kind*224+92)), asfloat(genomes.Load(p_1.kind*224+96)), asfloat(genomes.Load(p_1.kind*224+100)), asfloat(genomes.Load(p_1.kind*224+104)), asfloat(genomes.Load(p_1.kind*224+108)), asfloat(genomes.Load(p_1.kind*224+112)), asfloat(genomes.Load(p_1.kind*224+116)), asfloat(genomes.Load(p_1.kind*224+120)), asfloat(genomes.Load(p_1.kind*224+124)), asfloat(genomes.Load(p_1.kind*224+128)), asfloat(genomes.Load(p_1.kind*224+132)), asfloat(genomes.Load(p_1.kind*224+136)), asfloat(genomes.Load(p_1.kind*224+140)), asfloat(genomes.Load(p_1.kind*224+144)), asfloat(genomes.Load(p_1.kind*224+148)), asfloat(genomes.Load(p_1.kind*224+152)), asuint(genomes.Load(p_1.kind*224+156)), asuint(genomes.Load(p_1.kind*224+160)), asuint(genomes.Load(p_1.kind*224+164)), asfloat(genomes.Load(p_1.kind*224+168)), asuint(genomes.Load(p_1.kind*224+172)), asfloat(genomes.Load(p_1.kind*224+176)), asfloat(genomes.Load(p_1.kind*224+180)), asfloat(genomes.Load(p_1.kind*224+184)), asfloat(genomes.Load(p_1.kind*224+188)), asfloat(genomes.Load4(p_1.kind*224+192)), asfloat(genomes.Load4(p_1.kind*224+208)));
                uint _e49 = n[0];
                n[0] = (_e49 + 1u);
                float _e55 = su.adhMin;
                if ((g.adhesion > _e55)) {
                    uint _e58 = n[1];
                    n[1] = (_e58 + 1u);
                }
                uint _e62 = n[8];
                n[8] = (_e62 + naga_f2u32((min(length(p_1.vel), 50.0) * 100.0)));
                uint _e71 = mask;
                mask = (_e71 | (1u << (p_1.kind & 31u)));
                if (_e40) {
                    local = (code_1 == 9u);
                } else {
                    local = false;
                }
                bool _e83 = local;
                if (_e83) {
                    uint _e85 = n[2];
                    n[2] = (_e85 + 1u);
                    if ((g.depth > 0u)) {
                        float _e96 = su.now;
                        const float _e99 = clockDiff(g.born, (_e96 - p_1.age));
                        local_1 = (abs(_e99) < 0.05);
                    } else {
                        local_1 = false;
                    }
                    bool _e104 = local_1;
                    if (_e104) {
                        uint _e106 = n[3];
                        n[3] = (_e106 + 1u);
                    }
                } else {
                    if (_e40) {
                        local_2 = (code_1 == 8u);
                    } else {
                        local_2 = false;
                    }
                    bool _e114 = local_2;
                    if (_e114) {
                        uint _e116 = n[4];
                        n[4] = (_e116 + 1u);
                    }
                }
            } else {
                if ((p_1.kind == HUSK)) {
                    local_3 = _e40;
                } else {
                    local_3 = false;
                }
                bool _e125 = local_3;
                if (_e125) {
                    if (!((code_1 == 1u))) {
                        local_4 = (code_1 == 2u);
                    } else {
                        local_4 = true;
                    }
                    bool _e134 = local_4;
                    if (_e134) {
                        uint _e136 = n[5];
                        n[5] = (_e136 + 1u);
                    } else {
                        if ((code_1 == 3u)) {
                            uint _e142 = n[6];
                            n[6] = (_e142 + 1u);
                        }
                    }
                } else {
                    if ((p_1.kind == SILT)) {
                        local_5 = _e40;
                    } else {
                        local_5 = false;
                    }
                    bool _e151 = local_5;
                    if (_e151) {
                        local_6 = (code_1 == 3u);
                    } else {
                        local_6 = false;
                    }
                    bool _e157 = local_6;
                    if (_e157) {
                        uint _e159 = n[6];
                        n[6] = (_e159 + 1u);
                    }
                }
            }
        }
    }
    uint _e168 = su.grid.x;
    uint _e173 = su.grid.x;
    uint _e178 = su.tile;
    uint2 _e183 = su.tiles;
    uint2 t = min(naga_div(uint2(naga_mod(c, _e168), naga_div(c, _e173)), (_e178).xx), (_e183 - (1u).xx));
    uint _e192 = su.tiles.x;
    uint o = (((t.y * _e192) + t.x) * 10u);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e229 = k;
            k = (_e229 + 1u);
        }
        loop_init_1 = false;
        uint _e200 = k;
        if ((_e200 < 10u)) {
        } else {
            break;
        }
        {
            uint _e203 = k;
            if ((_e203 == 7u)) {
                uint _e206 = mask;
                if ((_e206 != 0u)) {
                    uint _e213 = mask;
                    uint _e214; sout.InterlockedOr((o + 7u)*4, _e213, _e214);
                }
            } else {
                uint _e215 = k;
                uint _e217 = n[min(uint(_e215), 9u)];
                if ((_e217 != 0u)) {
                    uint _e221 = k;
                    uint _e224 = k;
                    uint _e226 = n[min(uint(_e224), 9u)];
                    uint _e227; sout.InterlockedAdd((o + _e221)*4, _e226, _e227);
                }
            }
        }
    }
    return;
}
