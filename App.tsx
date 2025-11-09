import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AppState } from './types';
import { fileToBase64, resizeAndCropImage } from './utils/imageUtils';
import { beautifyImage, editImage } from './services/geminiService';
import { CameraIcon, UploadIcon, MagicWandIcon, RefreshIcon, PrintIcon, XIcon, PencilIcon, DownloadIcon } from './components/icons';
import { translations } from './i18n';

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>('initial');
    const [originalImage, setOriginalImage] = useState<string | null>(null);
    const [processedImage, setProcessedImage] = useState<string | null>(null);
    const [editPrompt, setEditPrompt] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const [language, setLanguage] = useState<'en' | 'zh'>('en');

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const t = useCallback((key: keyof typeof translations.en) => {
        return translations[language][key] || translations.en[key];
    }, [language]);

    useEffect(() => {
        setLoadingMessage(t('loadingMessageAI'));
    }, [t]);

    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => {
            stopCamera();
        };
    }, [stopCamera]);
    
    const handleStartCamera = async () => {
        setError(null);
        setAppState('capturing');
        try {
            streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
            if (videoRef.current) {
                videoRef.current.srcObject = streamRef.current;
            }
        } catch (err) {
            console.error("Camera error:", err);
            setError(t('cameraError'));
            setAppState('initial');
        }
    };
    
    const handleCapturePhoto = async () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const context = canvas.getContext('2d');
            if(context) {
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg');
                stopCamera();

                setLoadingMessage(t('loadingMessageProcessing'));
                setAppState('processing');
                setError(null);
                try {
                    const resizedImage = await resizeAndCropImage(dataUrl, 600, 800);
                    setOriginalImage(resizedImage);
                    setAppState('image_ready');
                } catch (err) {
                    console.error("Image processing error:", err);
                    setError(t('imageProcessingError'));
                    setAppState('initial');
                }
            }
        }
    };
    
    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        setError(null);
        const file = event.target.files?.[0];
        if (file) {
            setLoadingMessage(t('loadingMessageProcessing'));
            setAppState('processing');
            try {
                const base64 = await fileToBase64(file);
                const resizedImage = await resizeAndCropImage(base64, 600, 800);
                setOriginalImage(resizedImage);
                setAppState('image_ready');
            } catch (err) {
                console.error("File processing error:", err);
                setError(t('fileProcessingError'));
                setAppState('initial');
            }
        }
    };

    const handleReset = () => {
        stopCamera();
        setAppState('initial');
        setOriginalImage(null);
        setProcessedImage(null);
        setEditPrompt('');
        setError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleApiCall = async (apiFunc: () => Promise<string>) => {
        setError(null);
        setLoadingMessage(t('loadingMessageAI'));
        setAppState('processing');
        try {
            const result = await apiFunc();
            setProcessedImage(result);
            setAppState('result_ready');
        } catch (err: any) {
            console.error("API Error:", err);
            setError(err.message || t('unknownApiError'));
            setAppState(processedImage ? 'result_ready' : 'image_ready');
        }
    };

    const handleBeautify = () => {
        if (!originalImage) return;
        handleApiCall(() => beautifyImage(originalImage, language));
    };

    const handleRegenerate = () => {
        if (!originalImage) return;
        handleApiCall(() => beautifyImage(originalImage, language));
    };

    const handleEdit = () => {
        if (!processedImage || !editPrompt) return;
        handleApiCall(() => editImage(processedImage, editPrompt));
    };
    
    const handlePrint = () => {
        window.print();
    };

    const handleDownload = () => {
        if (!processedImage) return;
        const link = document.createElement('a');
        link.href = processedImage;
        link.download = 'time-person-of-the-year.jpeg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const toggleLanguage = () => {
        setLanguage(prev => prev === 'en' ? 'zh' : 'en');
    };

    const renderInitial = () => (
        <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-2">{t('titlePart1')} <span className="text-red-500">{t('titlePart2')}</span></h1>
            <p className="text-gray-400 mb-8 max-w-xl mx-auto">{t('subtitle')}</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button onClick={() => fileInputRef.current?.click()} className="btn-primary">
                    <UploadIcon className="w-6 h-6 mr-2"/> {t('uploadButton')}
                </button>
                <button onClick={handleStartCamera} className="btn-secondary">
                    <CameraIcon className="w-6 h-6 mr-2"/> {t('webcamButton')}
                </button>
            </div>
        </div>
    );
    
    const renderCapturing = () => (
        <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
            <div className="w-full aspect-video bg-black rounded-lg overflow-hidden border-2 border-gray-700 mb-4">
                 <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover"></video>
            </div>
            <div className="flex gap-4">
                <button onClick={handleCapturePhoto} className="btn-primary">
                    <CameraIcon className="w-6 h-6 mr-2"/> {t('captureButton')}
                </button>
                <button onClick={handleReset} className="btn-secondary">
                    {t('cancelButton')}
                </button>
            </div>
        </div>
    );

    const renderImageReady = () => (
         <div className="flex flex-col items-center text-center">
            <h2 className="text-3xl font-bold mb-4">{t('imageReadyTitle')}</h2>
            <div className="relative w-full max-w-md mb-6">
                <img src={originalImage!} alt="Original" className="rounded-lg shadow-lg" />
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
                <button onClick={handleBeautify} className="btn-primary text-lg px-8 py-4">
                    <MagicWandIcon className="w-6 h-6 mr-3" /> {t('beautifyButton')}
                </button>
                <button onClick={handleReset} className="btn-secondary">
                    {t('startOverButton')}
                </button>
            </div>
        </div>
    );

    const renderResultReady = () => (
         <div className="w-full grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
            <div id="printable-area" className="relative w-full max-w-lg mx-auto lg:mx-0">
                <img src={processedImage!} alt="Processed" className="rounded-lg shadow-2xl w-full" />
                <div className="absolute top-4 left-4 bg-white text-black font-extrabold tracking-widest text-3xl md:text-4xl px-2 py-1 border-4 border-red-500">TIME</div>
            </div>
            <div className="flex flex-col gap-6">
                 <h2 className="text-3xl font-bold text-center lg:text-left">{t('resultTitle')}</h2>
                 <div className="relative">
                    <PencilIcon className="w-5 h-5 absolute top-1/2 -translate-y-1/2 left-3 text-gray-400" />
                    <input 
                        type="text" 
                        value={editPrompt} 
                        onChange={(e) => setEditPrompt(e.target.value)} 
                        placeholder={t('editPlaceholder')}
                        className="w-full bg-gray-800 border-2 border-gray-700 rounded-lg py-3 pr-4 pl-10 focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition"
                    />
                </div>
                <button onClick={handleEdit} disabled={!editPrompt.trim()} className="btn-primary w-full">{t('applyEditButton')}</button>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                     <button onClick={handleRegenerate} className="btn-secondary">
                        <RefreshIcon className="w-5 h-5 mr-2" /> {t('regenerateButton')}
                    </button>
                    <button onClick={handleDownload} className="btn-secondary">
                        <DownloadIcon className="w-5 h-5 mr-2" /> {t('downloadButton')}
                    </button>
                    <button onClick={handlePrint} className="btn-secondary">
                        <PrintIcon className="w-5 h-5 mr-2" /> {t('printButton')}
                    </button>
                </div>
                <button onClick={handleReset} className="w-full text-gray-400 hover:text-white transition py-2">
                    {t('startOverButton')}
                </button>
            </div>
        </div>
    );

    const renderContent = () => {
        switch (appState) {
            case 'initial': return renderInitial();
            case 'capturing': return renderCapturing();
            case 'image_ready': return renderImageReady();
            case 'result_ready': return renderResultReady();
            case 'processing':
                if (processedImage) return renderResultReady();
                if (originalImage) return renderImageReady();
                return renderInitial();
            default: return renderInitial();
        }
    }

    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 relative">
            
            <div className="absolute top-4 right-4 z-10">
                <button onClick={toggleLanguage} className="bg-gray-800 border border-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-700 transition">
                    {t('languageToggle')}
                </button>
            </div>

            {appState === 'processing' && (
                 <div className="absolute inset-0 bg-black bg-opacity-75 flex flex-col items-center justify-center z-50">
                    <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="mt-4 text-xl font-semibold">{loadingMessage}</p>
                </div>
            )}
            
            {error && (
                <div className="absolute top-5 bg-red-500 text-white py-2 px-4 rounded-lg flex items-center gap-4 z-50">
                   <span>{error}</span>
                   <button onClick={() => setError(null)}><XIcon className="w-5 h-5"/></button>
                </div>
            )}

            <main className="w-full max-w-6xl">
                {renderContent()}
            </main>
            
            <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleFileChange}
            />
            <canvas ref={canvasRef} className="hidden"></canvas>
            
            <style>{`
                .btn-primary {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0.75rem 1.5rem;
                    background-color: #EF4444; /* red-500 */
                    color: white;
                    font-weight: 600;
                    border-radius: 0.5rem;
                    transition: background-color 0.2s;
                    border: 2px solid transparent;
                }
                .btn-primary:hover:not(:disabled) {
                    background-color: #DC2626; /* red-600 */
                }
                 .btn-primary:disabled {
                    background-color: #991B1B; /* red-800 */
                    cursor: not-allowed;
                    opacity: 0.7;
                }
                .btn-secondary {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0.75rem 1.5rem;
                    background-color: transparent;
                    color: white;
                    font-weight: 600;
                    border-radius: 0.5rem;
                    transition: background-color 0.2s, color 0.2s;
                    border: 2px solid #4B5563; /* gray-600 */
                }
                .btn-secondary:hover {
                    background-color: #374151; /* gray-700 */
                }
            `}</style>
        </div>
    );
};

export default App;
