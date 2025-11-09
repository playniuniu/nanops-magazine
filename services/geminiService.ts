import { GoogleGenAI, Modality } from "@google/genai";
import { parseBase64 } from '../utils/imageUtils';

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const generationConfig = {
    responseModalities: [Modality.IMAGE],
};

const getBase64FromResult = (response: any): string | null => {
    const part = response?.candidates?.[0]?.content?.parts?.[0];
    if (part?.inlineData) {
        const { mimeType, data } = part.inlineData;
        return `data:${mimeType};base64,${data}`;
    }
    return null;
};

export const beautifyImage = async (imageBase64: string, language: 'en' | 'zh'): Promise<string> => {
    const parsed = parseBase64(imageBase64);
    if (!parsed) {
        throw new Error("Invalid image format.");
    }

    const prompts = {
        en: "Transform this photo to look like a 'Time Person of the Year' magazine cover. The style should be iconic, powerful, and professional with dramatic, high-contrast lighting. The background should be a solid, dark, muted color. The subject should be the main focus. Maintain the likeness of the person in the photo.",
        zh: "将这张照片转变为《时代》年度人物杂志封面的风格。风格应具有标志性、力量感和专业性，并带有戏剧性的高对比度光照。背景应为坚实的、深色的、柔和的颜色。主体应是主要焦点。保持照片中人物的相貌。"
    };

    const beautifyPrompt = prompts[language];

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                { inlineData: { data: parsed.data, mimeType: parsed.mimeType } },
                { text: beautifyPrompt }
            ],
        },
        config: generationConfig,
    });
    
    const resultImage = getBase64FromResult(response);
    if (!resultImage) {
        throw new Error("Failed to generate image from API.");
    }
    return resultImage;
};

export const editImage = async (imageBase64: string, prompt: string): Promise<string> => {
    const parsed = parseBase64(imageBase64);
    if (!parsed) {
        throw new Error("Invalid image format.");
    }
     if (!prompt.trim()) {
        throw new Error("Edit prompt cannot be empty.");
    }

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                { inlineData: { data: parsed.data, mimeType: parsed.mimeType } },
                { text: prompt }
            ],
        },
        config: generationConfig,
    });

    const resultImage = getBase64FromResult(response);
    if (!resultImage) {
        throw new Error("Failed to edit image from API.");
    }
    return resultImage;
};
