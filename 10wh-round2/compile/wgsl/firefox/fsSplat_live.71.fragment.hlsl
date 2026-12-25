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

struct PointOut {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

cbuffer view : register(b0) { View view; }
ByteAddressBuffer splatR : register(t14);

struct FragmentInput_fsSplat {
    float4 at_1 : SV_Position;
};

PointOut ConstructPointOut(float4 arg0, float4 arg1) {
    PointOut ret = (PointOut)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

PointOut fsSplat(FragmentInput_fsSplat fragmentinput_fssplat)
{
    float4 at = float4(fragmentinput_fssplat.at_1.xyz, 1.0 / fragmentinput_fssplat.at_1.w);
    float _e6 = view.res.x;
    uint q = (((naga_f2u32(at.y) * naga_f2u32(_e6)) + naga_f2u32(at.x)) * 5u);
    uint _e16 = asuint(splatR.Load(q*4));
    uint _e22 = asuint(splatR.Load((q + 1u)*4));
    uint _e28 = asuint(splatR.Load((q + 2u)*4));
    uint _e34 = asuint(splatR.Load((q + 3u)*4));
    float4 c = (float4(float(_e16), float(_e22), float(_e28), float(_e34)) / (4096.0).xxxx);
    uint _e44 = asuint(splatR.Load((q + 4u)*4));
    uint _e50 = asuint(splatR.Load((q + 3u)*4));
    float share = clamp((float(_e44) / max(float(_e50), 1.0)), 0.0, 1.0);
    const PointOut pointout = ConstructPointOut(c, (c * share));
    return pointout;
}
