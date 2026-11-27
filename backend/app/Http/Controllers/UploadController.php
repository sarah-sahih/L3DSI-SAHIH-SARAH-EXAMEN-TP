<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UploadController extends Controller
{
    public function store(Request $request)
    {
        if ($request->hasFile('file')) {
            $request->validate([
                'file' => 'required|file|max:20480', // max 20 Mo
            ]);

            $file = $request->file('file');
            $path = $file->store('attachments', 'public');

            return response()->json([
                'url'      => asset('storage/' . $path),
                'name'     => $file->getClientOriginalName(),
                'mimeType' => $file->getClientMimeType(),
                'size'     => $file->getSize(),
            ], 201);
        }

        $validated = $request->validate([
            'file_base64' => 'required|string',
            'name'        => 'required|string|max:255',
            'mimeType'    => 'nullable|string|max:255',
        ]);

        // Retire l'éventuel préfixe data:...;base64,
        $raw = preg_replace('/^data:[^;]+;base64,/', '', $validated['file_base64']);
        $binary = base64_decode($raw, true);
        if ($binary === false) {
            return response()->json(['message' => 'Fichier base64 invalide'], 422);
        }

        $ext = pathinfo($validated['name'], PATHINFO_EXTENSION);
        $filename = Str::random(40) . ($ext ? '.' . $ext : '');
        $path = 'attachments/' . $filename;
        Storage::disk('public')->put($path, $binary);

        return response()->json([
            'url'      => asset('storage/' . $path),
            'name'     => $validated['name'],
            'mimeType' => $validated['mimeType'] ?? 'application/octet-stream',
            'size'     => strlen($binary),
        ], 201);
    }
}
