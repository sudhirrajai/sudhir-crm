<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CrmSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AiController extends Controller
{
    /**
     * Get AI Settings
     */
    public function getSettings(): JsonResponse
    {
        $provider = CrmSetting::get('ai_provider', 'gemini');
        $geminiKey = CrmSetting::get('gemini_api_key', '');
        $geminiModel = CrmSetting::get('gemini_model', 'gemini-2.5-flash');
        if ($geminiModel === 'gemini-2.0-flash') {
            $geminiModel = 'gemini-2.5-flash';
            CrmSetting::set('gemini_model', 'gemini-2.5-flash', 'ai');
        }
        $groqKey = CrmSetting::get('groq_api_key', '');
        $groqModel = CrmSetting::get('groq_model', 'qwen/qwen3.8-27b');
        if (in_array($groqModel, ['llama-3.1-70b-versatile', 'mixtral-8x7b-32768', 'llama-3.3-70b-versatile'], true)) {
            $groqModel = 'qwen/qwen3.8-27b';
            CrmSetting::set('groq_model', 'qwen/qwen3.8-27b', 'ai');
        }
        $customPrompt = CrmSetting::get('ai_custom_instructions', '');

        return response()->json([
            'ai_provider' => $provider,
            'gemini_api_key' => $geminiKey,
            'gemini_model' => $geminiModel,
            'groq_api_key' => $groqKey,
            'groq_model' => $groqModel,
            'ai_custom_instructions' => $customPrompt,
            'has_gemini' => !empty($geminiKey),
            'has_groq' => !empty($groqKey),
        ]);
    }

    /**
     * Update AI Settings
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ai_provider' => 'nullable|string|in:gemini,groq,openai',
            'gemini_api_key' => 'nullable|string',
            'gemini_model' => 'nullable|string',
            'groq_api_key' => 'nullable|string',
            'groq_model' => 'nullable|string',
            'ai_custom_instructions' => 'nullable|string',
        ]);

        foreach ($validated as $key => $val) {
            if ($val !== null) {
                CrmSetting::set($key, $val, 'ai');
            }
        }

        return response()->json([
            'message' => 'AI Settings saved successfully',
            'settings' => $this->getSettings()->original,
        ]);
    }

    /**
     * Test API connection with chosen provider
     */
    public function testConnection(Request $request): JsonResponse
    {
        $provider = $request->input('provider', CrmSetting::get('ai_provider', 'gemini'));
        $apiKey = $request->input('api_key');
        $model = $request->input('model');

        if ($provider === 'groq') {
            $apiKey = $apiKey ?: CrmSetting::get('groq_api_key');
            $model = $model ?: CrmSetting::get('groq_model', 'qwen/qwen3.8-27b');

            if (empty($apiKey)) {
                return response()->json(['success' => false, 'message' => 'Groq API Key is not set. Please provide a key.'], 422);
            }

            try {
                $res = $this->postJson('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'messages' => [
                        ['role' => 'user', 'content' => 'Respond with "Groq Connected" and 1 brief sentence.']
                    ],
                    'max_tokens' => 150,
                ], [
                    'Authorization' => 'Bearer ' . $apiKey,
                ], 30);

                if ($res['status'] >= 200 && $res['status'] < 300) {
                    $reply = data_get($res['json'], 'choices.0.message.content')
                        ?: data_get($res['json'], 'choices.0.message.reasoning', 'Connected successfully');
                    return response()->json([
                        'success' => true,
                        'message' => 'Groq connection successful: ' . trim($reply),
                        'model' => $model,
                    ]);
                }

                $error = data_get($res['json'], 'error.message', 'Groq API returned HTTP ' . $res['status']);
                return response()->json(['success' => false, 'message' => $error], 400);
            } catch (\Throwable $e) {
                return response()->json(['success' => false, 'message' => 'Connection failed: ' . $e->getMessage()], 500);
            }
        }

        // Default: Gemini
        $apiKey = $apiKey ?: CrmSetting::get('gemini_api_key');
        $rawModel = $model ?: CrmSetting::get('gemini_model', 'gemini-2.5-flash');
        $cleanModel = trim((string) $rawModel);
        if (Str::startsWith($cleanModel, 'models/')) {
            $cleanModel = substr($cleanModel, 7);
        }
        if (empty($cleanModel) || $cleanModel === 'gemini-2.0-flash') {
            $cleanModel = 'gemini-2.5-flash';
        }

        if (empty($apiKey)) {
            return response()->json(['success' => false, 'message' => 'Google Gemini API Key is not set. Please provide a key.'], 422);
        }

        try {
            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$cleanModel}:generateContent?key={$apiKey}";
            $res = $this->postJson($endpoint, [
                'contents' => [
                    [
                        'parts' => [
                            ['text' => 'Respond with "Gemini Connected" and 1 brief sentence.']
                        ]
                    ]
                ],
                'generationConfig' => [
                    'maxOutputTokens' => 50,
                ]
            ], [
                'x-goog-api-key' => $apiKey,
            ], 30);

            if ($res['status'] >= 200 && $res['status'] < 300) {
                $reply = data_get($res['json'], 'candidates.0.content.parts.0.text', 'Connected successfully');
                return response()->json([
                    'success' => true,
                    'message' => 'Gemini connection successful: ' . trim($reply),
                    'model' => $cleanModel,
                ]);
            }

            $error = data_get($res['json'], 'error.message', 'Gemini API returned HTTP ' . $res['status']);
            return response()->json(['success' => false, 'message' => $error], 400);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Connection failed: ' . $e->getMessage()], 500);
        }
    }

    /**
     * AI Agent: Generate or Refine Documents from plain English
     */
    public function generateDocument(Request $request): JsonResponse
    {
        $request->validate([
            'prompt' => 'required|string|min:3',
            'doc_type' => 'nullable|string',
            'title' => 'nullable|string',
            'current_content' => 'nullable|string',
            'action' => 'nullable|string|in:create,append,refine',
            'provider' => 'nullable|string|in:gemini,groq',
            'model' => 'nullable|string',
        ]);

        $userPrompt = $request->input('prompt');
        $docType = $request->input('doc_type', 'brd');
        $existingTitle = $request->input('title', '');
        $currentContent = $request->input('current_content', '');
        $action = $request->input('action', 'create');

        $provider = $request->input('provider', CrmSetting::get('ai_provider', 'gemini'));

        $customInstructions = CrmSetting::get('ai_custom_instructions', '');

        // Construct high-precision system prompt for professional Word document HTML output
        $systemPrompt = <<<PROMPT
You are Antigravity AI Document Copilot, an elite Enterprise Solutions Architect, Technical Lead, and Business Consultant for Freelancer Studio.
Your mission is to generate clean, highly-structured, professional documents (BRD, Proposals, Statements of Work, Milestone Roadmaps, Architecture Specifications) based on the user's plain English request.

CRITICAL FORMATTING RULES:
1. Output ONLY semantic, valid HTML elements ready to be directly injected into a Tiptap rich document editor.
2. DO NOT output ```html markdown fences, <html>, <head>, or <body> tags. Output only inner HTML tags.
3. STRICT ORDER & COMPLETENESS: Preserve EVERY section, module, feature, requirement, and bullet point from the user's request in exact sequential order (e.g. 1, 2, 3, 4... never skip, drop, omit, or reorder numbered sections). If the user pastes raw PDF text with page markers (like "Page 2", "Page 3") or broken numbering, remove the page markers and normalize section numbering cleanly in sequence.
4. CONSISTENT HEADING HIERARCHY: Use <h1> for the document title, <h2> consistently for all top-level numbered sections (e.g. 1., 2., 3. ... 13.), and <h3> consistently for sub-sections (e.g. 8.1, 8.2). Never mix top-level section numbers across <h2> and <h3>. Keep Terms & Conditions cleanly at the end of the document if present.
5. Use standard <p> tags for paragraphs with clear, professional prose.
6. Use <ul> and <ol> with <li> for lists.
7. Use <blockquote> for highlighted notes, client assumptions, or callouts.
8. Use <hr /> for clean visual section dividers.
9. TABLES: Whenever comparing features, outlining timeline phases, detailing pricing tiers, or mapping project responsibilities, format them as structured HTML <table> elements with <thead>, <tr>, <th>, <tbody>, and <td> with descriptive content.
10. IMAGES: Only include <img> tags if the user explicitly asks for an image/diagram or provides an image URL. Do NOT insert unrelated stock photos.
11. TONE: Authoritative, polished, executive-ready, and technically accurate.

{$customInstructions}
PROMPT;

        if ($action === 'refine' && !empty($currentContent)) {
            $contextPrompt = "Current Document Content:\n" . Str::limit($currentContent, 24000) . "\n\nUser Refinement Request: " . $userPrompt . "\n\nPlease revise, update, or expand the document incorporating the user's instructions while keeping ALL sections in exact sequential order.";
        } elseif ($action === 'append' && !empty($currentContent)) {
            $contextPrompt = "The user already has this document drafted:\n" . Str::limit($currentContent, 16000) . "\n\nThe user wants to APPEND a new section based on this instruction: " . $userPrompt . "\n\nGenerate ONLY the new section HTML (with <h2>/<h3>, tables, paragraphs) to be cleanly appended to the end of the existing document.";
        } else {
            $contextPrompt = "Document Type: " . strtoupper($docType) . ($existingTitle ? " (Title: {$existingTitle})" : "") . "\nUser Request: " . $userPrompt . "\n\nGenerate the complete, thorough, production-grade document in clean HTML, preserving every requested section in exact sequential order.";
        }

        $rawResponseText = '';

        if ($provider === 'groq') {
            $apiKey = CrmSetting::get('groq_api_key');
            $model = $request->input('model') ?: CrmSetting::get('groq_model', 'qwen/qwen3.8-27b');

            if (empty($apiKey)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Groq API Key is not configured. Please set your API key in Settings.',
                ], 422);
            }

            try {
                $res = $this->postJson('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'messages' => [
                        ['role' => 'system', 'content' => $systemPrompt],
                        ['role' => 'user', 'content' => $contextPrompt],
                    ],
                    'temperature' => 0.35,
                    'max_tokens' => 6000,
                ], [
                    'Authorization' => 'Bearer ' . $apiKey,
                ], 60);

                if ($res['status'] < 200 || $res['status'] >= 300) {
                    return response()->json([
                        'success' => false,
                        'message' => data_get($res['json'], 'error.message', 'Groq API request failed with code ' . $res['status']),
                    ], 400);
                }

                $rawResponseText = data_get($res['json'], 'choices.0.message.content', '');
            } catch (\Throwable $e) {
                return response()->json(['success' => false, 'message' => 'Groq Error: ' . $e->getMessage()], 500);
            }
        } else {
            // Gemini (Interactions & Google AI REST)
            $apiKey = CrmSetting::get('gemini_api_key');
            $rawModel = $request->input('model') ?: CrmSetting::get('gemini_model', 'gemini-2.5-flash');
            $cleanModel = trim((string) $rawModel);
            if (Str::startsWith($cleanModel, 'models/')) {
                $cleanModel = substr($cleanModel, 7);
            }
            if (empty($cleanModel) || $cleanModel === 'gemini-2.0-flash') {
                $cleanModel = 'gemini-2.5-flash';
            }

            if (empty($apiKey)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Google Gemini API Key is not configured. Please set your API key in Settings.',
                ], 422);
            }

            $modelsToTry = array_values(array_unique([
                $cleanModel,
                'gemini-2.5-flash',
                'gemini-2.5-flash-lite',
                'gemini-2.5-pro',
            ]));

            $lastError = 'Gemini API request failed.';
            $succeeded = false;

            try {
                foreach ($modelsToTry as $tryModel) {
                    $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$tryModel}:generateContent?key={$apiKey}";
                    $res = $this->postJson($endpoint, [
                        'contents' => [
                            [
                                'parts' => [
                                    ['text' => $systemPrompt . "\n\n" . $contextPrompt]
                                ]
                            ]
                        ],
                        'generationConfig' => [
                            'temperature' => 0.2,
                            'maxOutputTokens' => 16384,
                        ]
                    ], [
                        'x-goog-api-key' => $apiKey,
                    ], 60);

                    if ($res['status'] >= 200 && $res['status'] < 300) {
                        $rawResponseText = data_get($res['json'], 'candidates.0.content.parts.0.text', '');
                        $succeeded = true;
                        break;
                    }

                    $errMsg = data_get($res['json'], 'error.message', 'Gemini API request failed with code ' . $res['status']);
                    $lastError = $errMsg;

                    // Retry with next fallback model if experiencing high demand / overloaded / rate limited / not found
                    if (!in_array($res['status'], [404, 429, 500, 503], true) && !Str::contains(strtolower($errMsg), ['high demand', 'overloaded', 'unavailable'])) {
                        break;
                    }
                }

                if (!$succeeded) {
                    return response()->json([
                        'success' => false,
                        'message' => $lastError,
                    ], 400);
                }
            } catch (\Throwable $e) {
                return response()->json(['success' => false, 'message' => 'Gemini Error: ' . $e->getMessage()], 500);
            }
        }

        // Clean up markdown code fences if AI produced any
        $cleanHtml = $rawResponseText;
        if (preg_match('/^```(?:html)?\s*(.*?)\s*```$/s', trim($cleanHtml), $matches)) {
            $cleanHtml = $matches[1];
        }

        // Extract suggested title if not provided
        $suggestedTitle = $existingTitle;
        if (empty($suggestedTitle)) {
            if (preg_match('/<h[12][^>]*>(.*?)<\/h[12]>/i', $cleanHtml, $titleMatch)) {
                $suggestedTitle = strip_tags($titleMatch[1]);
            } else {
                $suggestedTitle = Str::headline(Str::limit($userPrompt, 50));
            }
        }

        return response()->json([
            'success' => true,
            'html' => trim($cleanHtml),
            'title' => $suggestedTitle,
            'doc_type' => $docType,
            'provider' => $provider,
            'action' => $action,
        ]);
    }

    /**
     * Send JSON POST request using native cURL (bypassing StreamHandler/fopen issues on Windows)
     * with fallback to Laravel Http client.
     */
    private function postJson(string $url, array $payload, array $headers = [], int $timeout = 30): array
    {
        $caPath = 'C:\\laragon\\etc\\ssl\\cacert.pem';
        $hasCa = file_exists($caPath);

        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            $headerLines = ['Content-Type: application/json'];
            foreach ($headers as $k => $v) {
                $headerLines[] = "{$k}: {$v}";
            }

            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => json_encode($payload),
                CURLOPT_HTTPHEADER => $headerLines,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => $timeout,
                CURLOPT_CONNECTTIMEOUT => 15,
                CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
                CURLOPT_SSL_VERIFYPEER => $hasCa,
            ]);

            if ($hasCa) {
                curl_setopt($ch, CURLOPT_CAINFO, $caPath);
            }

            $body = curl_exec($ch);
            $errno = curl_errno($ch);
            $error = curl_error($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($errno !== 0) {
                throw new \RuntimeException("cURL Error ({$errno}): {$error}");
            }

            $decoded = json_decode((string) $body, true);
            return [
                'status' => $status,
                'body' => (string) $body,
                'json' => is_array($decoded) ? $decoded : [],
            ];
        }

        $options = [
            'timeout' => $timeout,
            'connect_timeout' => 15,
            'force_ip_resolve' => 'v4',
            'verify' => $hasCa ? $caPath : true,
        ];

        $response = Http::withHeaders(array_merge(['Content-Type' => 'application/json'], $headers))
            ->withOptions($options)
            ->post($url, $payload);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
            'json' => $response->json() ?? [],
        ];
    }
}
