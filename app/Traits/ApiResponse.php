<?php

namespace App\Traits;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\ResourceCollection;

trait ApiResponse
{
    /**
     * Kembalikan respons JSON sukses standar.
     */
    protected function successResponse(
        mixed $data = null,
        string $message = 'Berhasil.',
        int $statusCode = 200,
        array $extra = []
    ): JsonResponse {
        $payload = [
            'success' => true,
            'message' => $message,
            'data' => $data,
        ];

        if (! empty($extra)) {
            $payload = array_merge($payload, $extra);
        }

        return response()->json($payload, $statusCode);
    }

    /**
     * Kembalikan respons JSON sukses dengan metadata paginasi seragam.
     */
    protected function paginatedResponse(
        LengthAwarePaginator|ResourceCollection $paginator,
        string $message = 'Data berhasil dimuat.',
        array $extra = []
    ): JsonResponse {
        if ($paginator instanceof ResourceCollection) {
            $resourcePaginator = $paginator->resource;
            $items = $paginator->resolve(request());
        } else {
            $resourcePaginator = $paginator;
            $items = $paginator->items();
        }

        $payload = [
            'success' => true,
            'message' => $message,
            'data' => $items,
            'meta' => [
                'current_page' => $resourcePaginator->currentPage(),
                'last_page' => $resourcePaginator->lastPage(),
                'per_page' => $resourcePaginator->perPage(),
                'total' => $resourcePaginator->total(),
            ],
        ];

        if (! empty($extra)) {
            $payload = array_merge($payload, $extra);
        }

        return response()->json($payload, 200);
    }

    /**
     * Kembalikan respons JSON error standar.
     */
    protected function errorResponse(
        string $message = 'Terjadi kesalahan.',
        int $statusCode = 400,
        mixed $errors = null,
        ?string $errorCode = null
    ): JsonResponse {
        $payload = [
            'success' => false,
            'message' => $message,
        ];

        if ($errorCode !== null) {
            $payload['error_code'] = $errorCode;
        }

        if ($errors !== null) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $statusCode);
    }
}

