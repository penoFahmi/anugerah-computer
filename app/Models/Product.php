<?php

namespace App\Models;

use App\Enums\ProductStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'slug',
    'name',
    'brand',
    'processor',
    'ram',
    'storage',
    'vga',
    'condition_notes',
    'purchase_price',
    'selling_price',
    'image_path',
    'warranty_days',
    'status'
])]
class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'purchase_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'warranty_days' => 'integer',
            'status' => ProductStatus::class,
        ];
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)
            ->orderByDesc('is_primary')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    /**
     * Sinkronkan kolom legacy `image_path` dengan foto utama (is_primary) atau foto pertama.
     */
    public function syncPrimaryImage(): void
    {
        $images = $this->images()->get();

        if ($images->isEmpty()) {
            if ($this->image_path !== null) {
                $this->forceFill(['image_path' => null])->save();
            }

            return;
        }

        $primary = $images->firstWhere('is_primary', true) ?? $images->first();

        // Pastikan hanya tepat satu baris yang berstatus is_primary = true
        $this->images()
            ->where('id', '!=', $primary->id)
            ->where('is_primary', true)
            ->update(['is_primary' => false]);

        if (! $primary->is_primary) {
            $primary->forceFill(['is_primary' => true])->save();
        }

        if ($this->image_path !== $primary->image_path) {
            $this->forceFill(['image_path' => $primary->image_path])->save();
        }
    }

    public function onlineBookings()
    {
        return $this->hasMany(OnlineBooking::class);
    }

    public function posTransactionItems()
    {
        return $this->hasMany(PosTransactionItem::class);
    }
}
