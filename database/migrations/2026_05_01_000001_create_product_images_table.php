<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->string('image_path');
            $table->string('caption', 80)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->index(['product_id', 'sort_order']);
        });

        // Backfill foto utama lama (products.image_path) agar langsung muncul di galeri multi-foto
        $now = now();
        $products = DB::table('products')
            ->whereNotNull('image_path')
            ->where('image_path', '!=', '')
            ->get(['id', 'image_path']);

        if ($products->isNotEmpty()) {
            $rows = $products->map(fn ($product) => [
                'product_id' => $product->id,
                'image_path' => $product->image_path,
                'caption' => 'Tampak Depan',
                'sort_order' => 0,
                'is_primary' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ])->all();

            DB::table('product_images')->insert($rows);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('product_images');
    }
};

