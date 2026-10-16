// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { generateImage } from "ai";
import { generateRecipeImage, IMAGE_MODELS, PICTOGRAM_MODELS } from "../lib/image-service";
vi.mock("ai",()=>({generateImage:vi.fn(),createGateway:()=>({imageModel:(id:string)=>id}),gateway:{imageModel:(id:string)=>id}}));
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
const result={image:{mediaType:"image/png",base64:png}};
beforeEach(()=>vi.stubEnv("AI_GATEWAY_API_KEY","test"));
afterEach(()=>{vi.resetAllMocks();vi.unstubAllEnvs();vi.useRealTimers();});
it.each(["COVER","STEP_REFERENCE","ARASSAC_PICTOGRAM"] as const)("generates %s with the selected Vercel image model",async type=>{
 vi.stubEnv("AI_GATEWAY_IMAGE_MODEL","invalid/stale");vi.stubEnv("GEMINI_IMAGE_MODEL","invalid");
 vi.mocked(generateImage).mockResolvedValue(result as never);
 const actual=await generateRecipeImage({type,promptText:"Tomate"});
 const selected = type === "ARASSAC_PICTOGRAM" ? PICTOGRAM_MODELS[0] : IMAGE_MODELS[0];
 expect(actual.provider).toBe(`vercel-ai-gateway:${selected}`);expect(actual.imageUrl).toBe(`data:image/png;base64,${png}`);
 expect(generateImage).toHaveBeenCalledWith(expect.objectContaining({model:selected,n:1,aspectRatio:type==="COVER"?"16:9":"1:1",maxRetries:0}));
 expect(vi.mocked(generateImage).mock.calls[0][0]).not.toHaveProperty("size");
});
it("keeps pictograms flat and photos faithful to the current action",async()=>{
 vi.mocked(generateImage).mockResolvedValue(result as never);
 const pictogram=await generateRecipeImage({type:"ARASSAC_PICTOGRAM",promptText:"Cortar tomate"});
 expect(pictogram.promptUsed).toContain("no photorealism");
 expect(pictogram.promptUsed).not.toContain("documentary");
 const photo=await generateRecipeImage({type:"STEP_REFERENCE",promptText:"Cortar tomate"});
 expect(photo.promptUsed).toContain("exactly the described action");
 expect(photo.promptUsed).toContain("no added ingredients");
 expect(photo.provider).toBe("vercel-ai-gateway:bfl/flux-2-pro");
});
it("falls back within Vercel after an upstream failure",async()=>{
 vi.mocked(generateImage).mockRejectedValueOnce({statusCode:500,message:"private provider body"}).mockResolvedValueOnce(result as never);
 expect((await generateRecipeImage({type:"COVER",promptText:"Arroz"})).provider).toContain(IMAGE_MODELS[1]);expect(generateImage).toHaveBeenCalledTimes(2);
});
it.each([[401,"IMAGE_PROVIDER_AUTH"],[403,"IMAGE_PROVIDER_AUTH"],[402,"IMAGE_PROVIDER_CREDITS"],[429,"IMAGE_PROVIDER_RATE_LIMITED"]])("does not blindly retry status %s",async(status,code)=>{
 vi.mocked(generateImage).mockRejectedValue({statusCode:status,message:"secret body"});
 await expect(generateRecipeImage({type:"COVER",promptText:"Arroz"})).rejects.toMatchObject({code});expect(generateImage).toHaveBeenCalledTimes(1);
});
it("rejects empty image data and tries the fallback",async()=>{
 vi.mocked(generateImage).mockResolvedValueOnce({image:{mediaType:"text/html",base64:"bad"}} as never).mockResolvedValueOnce(result as never);
 expect((await generateRecipeImage({type:"STEP_REFERENCE",promptText:"Cortar"})).provider).toContain(IMAGE_MODELS[1]);
});
it("reports missing credentials before contacting the provider",async()=>{
 for(const key of ["AI_GATEWAY_API_KEY","VERCEL_AI_GATEWAY_API_KEY","VERCEL_AI_API","VERCEL_OIDC_TOKEN","VERCEL"])vi.stubEnv(key,"");
 await expect(generateRecipeImage({type:"COVER",promptText:"Arroz"})).rejects.toMatchObject({code:"IMAGE_PROVIDER_AUTH",retryable:false});expect(generateImage).not.toHaveBeenCalled();
});
it("stops when the shared deadline is exhausted",async()=>{
 vi.useFakeTimers();vi.mocked(generateImage).mockImplementation(async()=>{vi.setSystemTime(Date.now()+50001);throw new DOMException("Timed out","TimeoutError");});
 await expect(generateRecipeImage({type:"COVER",promptText:"Arroz"})).rejects.toMatchObject({code:"IMAGE_PROVIDER_TIMEOUT"});expect(generateImage).toHaveBeenCalledTimes(1);
});
