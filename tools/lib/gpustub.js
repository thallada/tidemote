// A WebGPU that does nothing, for a page on a machine without a GPU (an init script): every object is made, every call
// taken, every readback zeros. The page's own JS and DOM run as they do, so what it asks of the GPU can be counted
// (tools/still-check.mjs --stub); nothing is drawn, and no world lives.
(() => {
  class GPUObject { constructor(o) { Object.assign(this, o); } destroy() {} }
  class GPUBuffer extends GPUObject {
    constructor(d) { super({ size: d.size, usage: d.usage, label: d.label || '' }); if (d.mappedAtCreation) this.getMappedRange(); }
    mapAsync() { return new Promise((r) => setTimeout(r, 8)); }
    #ab = null;
    getMappedRange(o = 0, n = this.size - o) { this.#ab ||= new ArrayBuffer(this.size); return o === 0 && n === this.size ? this.#ab : this.#ab.slice(o, o + n); }
    unmap() {}
  }
  class GPUTexture extends GPUObject {
    constructor(d) { const s = d.size; super({ width: s.width ?? s[0], height: s.height ?? s[1] ?? 1, depthOrArrayLayers: s[2] ?? 1, mipLevelCount: d.mipLevelCount || 1, format: d.format, usage: d.usage, label: d.label || '' }); }
    createView() { return new GPUObject(); }
  }
  const nop = () => {}, takes = (names) => Object.fromEntries(names.split(' ').map((n) => [n, nop]));
  const pass = takes('setPipeline setBindGroup setVertexBuffer setIndexBuffer draw drawIndexed drawIndirect drawIndexedIndirect dispatchWorkgroups dispatchWorkgroupsIndirect end setViewport setScissorRect setStencilReference setBlendConstant pushDebugGroup popDebugGroup');
  const encoder = { ...takes('copyBufferToBuffer copyTextureToBuffer copyBufferToTexture copyTextureToTexture clearBuffer resolveQuerySet pushDebugGroup popDebugGroup'), beginRenderPass: () => pass, beginComputePass: () => pass, finish: () => ({}) };
  const limits = { maxTextureDimension2D: 16384, maxTextureDimension1D: 16384, maxTextureDimension3D: 2048, maxTextureArrayLayers: 2048, maxBindGroups: 4, maxBindingsPerBindGroup: 1000, maxStorageBuffersPerShaderStage: 16, maxStorageTexturesPerShaderStage: 8,
    maxSampledTexturesPerShaderStage: 48, maxSamplersPerShaderStage: 16, maxUniformBuffersPerShaderStage: 12, maxUniformBufferBindingSize: 65536, maxStorageBufferBindingSize: 2 ** 31 - 4, maxBufferSize: 2 ** 31, minUniformBufferOffsetAlignment: 256,
    minStorageBufferOffsetAlignment: 256, maxVertexBuffers: 8, maxVertexAttributes: 30, maxInterStageShaderVariables: 28, maxColorAttachments: 8, maxColorAttachmentBytesPerSample: 128, maxComputeWorkgroupStorageSize: 32768, maxComputeInvocationsPerWorkgroup: 1024,
    maxComputeWorkgroupSizeX: 1024, maxComputeWorkgroupSizeY: 1024, maxComputeWorkgroupSizeZ: 64, maxComputeWorkgroupsPerDimension: 65535 };
  const info = { vendor: 'stub', architecture: '', description: '', device: '' };
  const pipeline = (d) => new GPUObject({ label: d.label || '', getBindGroupLayout: () => new GPUObject() });
  class GPUDevice extends EventTarget {
    limits = limits; features = new Set(); lost = new Promise(nop); adapterInfo = info;
    queue = { ...takes('writeBuffer writeTexture copyExternalImageToTexture submit'), onSubmittedWorkDone: () => new Promise((r) => setTimeout(r, 6)) };
    createBuffer(d) { return new GPUBuffer(d); }
    createTexture(d) { return new GPUTexture(d); }
    createCommandEncoder() { return { ...encoder }; }
    createShaderModule() { return new GPUObject({ getCompilationInfo: async () => ({ messages: [] }) }); }
    createComputePipeline = pipeline; createRenderPipeline = pipeline;
    createComputePipelineAsync = async (d) => pipeline(d); createRenderPipelineAsync = async (d) => pipeline(d);
    pushErrorScope() {} async popErrorScope() { return null; } destroy() {}
  }
  for (const n of ['createBindGroup', 'createBindGroupLayout', 'createPipelineLayout', 'createSampler', 'createQuerySet']) GPUDevice.prototype[n] = () => new GPUObject();
  const adapter = { info, limits, features: new Set(), isFallbackAdapter: false, requestDevice: async () => new GPUDevice() };
  Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => adapter, getPreferredCanvasFormat: () => 'bgra8unorm', wgslLanguageFeatures: new Set() }, configurable: true });
  const real = HTMLCanvasElement.prototype.getContext, contexts = new WeakMap();
  HTMLCanvasElement.prototype.getContext = function (kind, o) {
    if (kind !== 'webgpu') return real.call(this, kind, o);
    let cfg = null;
    if (!contexts.has(this)) contexts.set(this, { canvas: this, configure(c) { cfg = c; }, unconfigure() {}, getConfiguration: () => cfg, getCurrentTexture: () => new GPUTexture({ size: [this.width, this.height], format: cfg?.format }) });
    return contexts.get(this);
  };
})();
