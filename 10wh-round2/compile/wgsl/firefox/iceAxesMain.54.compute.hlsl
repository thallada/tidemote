struct IceShow {
    float k;
    uint cells;
    uint w;
    uint h;
};

RWByteAddressBuffer heat : register(u0);
cbuffer u : register(b1) { IceShow u; }

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

float shownAt(int x, int y)
{
    uint _e4 = u.w;
    uint _e8 = u.h;
    int2 g = int2(int(_e4), int(_e8));
    int2 w = naga_mod(asint(asuint(naga_mod(int2(x, y), g)) + asuint(g)), g);
    uint _e21 = u.w;
    uint _e28; heat.InterlockedOr(((2097156u + (uint(w.y) * _e21)) + uint(w.x))*4, 0, _e28);
    return asfloat(_e28);
}

float hashI(float2 p)
{
    float3 p3_ = (float3)0;

    p3_ = frac((float3(p.xyx) * 0.1031));
    float3 _e7 = p3_;
    float3 _e8 = p3_;
    float3 _e9 = p3_;
    p3_ = (_e7 + (dot(_e8, (_e9.yzx + (33.33).xxx))).xxx);
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return frac(((_e18 + _e20) * _e23));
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

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

[numthreads(64, 1, 1)]
void iceAxesMain(uint3 gid : SV_DispatchThreadID)
{
    float m = (float)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    float best = 0.0;
    float bd = -1000000000.0;
    int k = int(0);

    uint _e3 = u.w;
    uint _e7 = u.h;
    float2 world = float2(float(_e3), float(_e7));
    float2 N = max(round((world / (2.0).xx)), (3.0).xx);
    uint n = (naga_f2u32(N.x) * naga_f2u32(N.y));
    if ((gid.x >= n)) {
        return;
    }
    float2 cell = float2(float(naga_mod(gid.x, naga_f2u32(N.x))), float(naga_div(gid.x, naga_f2u32(N.x))));
    const float _e38 = hashI((cell + (0.37).xx));
    float th = (_e38 * 6.2831855);
    const float _e44 = hashI((cell + (31.0).xx));
    const float _e48 = hashI((cell + (48.3).xx));
    float2 ctr = (((cell + (float2(_e44, _e48) * 0.64)) + (0.18).xx) * (world / N));
    float2 uc = (ctr - (0.5).xx);
    int2 ic = naga_f2i32(floor(uc));
    float2 tc = (uc - floor(uc));
    const float _e67 = shownAt(ic.x, ic.y);
    const float _e72 = shownAt(asint(asuint(ic.x) + asuint(int(1))), ic.y);
    const float _e79 = shownAt(ic.x, asint(asuint(ic.y) + asuint(int(1))));
    const float _e86 = shownAt(asint(asuint(ic.x) + asuint(int(1))), asint(asuint(ic.y) + asuint(int(1))));
    float ctrShare = lerp(lerp(_e67, _e72, tc.x), lerp(_e79, _e86, tc.x), tc.y);
    int cx = naga_f2i32(round(uc.x));
    int cy = naga_f2i32(round(uc.y));
    const float _e101 = shownAt(asint(asuint(cx) - asuint(int(1))), asint(asuint(cy) - asuint(int(1))));
    const float _e104 = shownAt(cx, asint(asuint(cy) - asuint(int(1))));
    const float _e109 = shownAt(asint(asuint(cx) + asuint(int(1))), asint(asuint(cy) - asuint(int(1))));
    const float _e112 = shownAt(asint(asuint(cx) - asuint(int(1))), cy);
    const float _e113 = shownAt(cx, cy);
    const float _e116 = shownAt(asint(asuint(cx) + asuint(int(1))), cy);
    const float _e121 = shownAt(asint(asuint(cx) - asuint(int(1))), asint(asuint(cy) + asuint(int(1))));
    const float _e124 = shownAt(cx, asint(asuint(cy) + asuint(int(1))));
    const float _e129 = shownAt(asint(asuint(cx) + asuint(int(1))), asint(asuint(cy) + asuint(int(1))));
    float max3x3_ = max(max(max(_e101, _e104), max(_e109, _e112)), max(max(_e113, _e116), max(max(_e121, _e124), _e129)));
    float avg3x3_ = ((((4.0 * _e113) + (2.0 * (((_e104 + _e112) + _e116) + _e124))) + (((_e101 + _e109) + _e121) + _e129)) * 0.0625);
    float grainShare = clamp(max(ctrShare, avg3x3_), 0.0, 0.99);
    uint at = (2621448u + gid.x);
    uint _e161; heat.InterlockedOr(at*4, 0, _e161);
    float prev = asfloat(_e161);
    m = floor(prev);
    float _e165 = m;
    if ((_e165 >= 6.0)) {
        float _e172 = u.k;
        local = (_e172 < 1.0);
    } else {
        local = false;
    }
    bool _e176 = local;
    if (_e176) {
        local_1 = (max3x3_ >= 0.002);
    } else {
        local_1 = false;
    }
    bool locked = local_1;
    if (!(locked)) {
        float _e186 = u.k;
        if ((_e186 >= 1.0)) {
            m = 0.0;
        } else {
            float _e190 = m;
            if ((_e190 >= 6.0)) {
                float _e193 = m;
                m = (_e193 - 6.0);
            }
        }
        float2 gr = -(float2((((_e109 + (2.0 * _e116)) + _e129) - ((_e101 + (2.0 * _e112)) + _e121)), (((_e121 + (2.0 * _e124)) + _e129) - ((_e101 + (2.0 * _e104)) + _e109))));
        if ((length(gr) > 0.0001)) {
            uint2 loop_bound = uint2(4294967295u, 4294967295u);
            bool loop_init = true;
            while(true) {
                if (all(loop_bound == uint2(0u, 0u))) { break; }
                loop_bound -= uint2(loop_bound.y == 0u, 1u);
                if (!loop_init) {
                    int _e242 = k;
                    k = asint(asuint(_e242) + asuint(int(1)));
                }
                loop_init = false;
                int _e225 = k;
                if ((_e225 < int(6))) {
                } else {
                    break;
                }
                {
                    int _e228 = k;
                    float a = (th + (float(_e228) * 1.0471976));
                    float dk = dot(gr, float2(cos(a), sin(a)));
                    float _e237 = bd;
                    if ((dk > _e237)) {
                        bd = dk;
                        int _e239 = k;
                        best = float(_e239);
                    }
                }
            }
            float _e244 = best;
            m = _e244;
        }
        if ((max3x3_ >= 0.01)) {
            float _e247 = m;
            m = (_e247 + 6.0);
        }
    }
    float _e252 = m;
    { uint dummy = 0; heat.InterlockedExchange(at*4, asuint((_e252 + (grainShare * 0.5))), dummy); }
    return;
}
