<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Content;
use App\Models\Pack;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Query\Builder as Query;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ContentCatalog
{
    /** @return Collection<int, Pack> */
    public function availablePacks(ContentType $type): Collection
    {
        return Pack::whereIn('id', $this->matches($type)->select('pack_tag.pack_id'))
            ->orderBy('name')->get(['id', 'name']);
    }

    /** @param list<int> $packIds
     * @return Builder<Content>
     */
    public function query(ContentType $type, array $packIds): Builder
    {
        $packIds = array_values(array_unique($packIds));
        if (count($packIds) > 3 || ($packIds !== [] && Pack::whereKey($packIds)->count() !== count($packIds))) {
            throw ValidationException::withMessages(['packs' => __('admin.invalid_packs')]);
        }

        $matches = $this->matches($type)->select('content_tag.content_id');
        if ($packIds !== []) {
            $matches->whereIn('pack_tag.pack_id', $packIds);
        }

        return Content::whereIn('contents.id', $matches);
    }

    // Both pivots have unique pairs. A content/pack pair is eligible only when
    // every required tag matched that same item. Empty packs have no join rows.
    private function matches(ContentType $type): Query
    {
        $sizes = DB::table('pack_tag')->selectRaw('pack_id, COUNT(*) AS required_tags')->groupBy('pack_id');

        return DB::table('pack_tag')
            ->joinSub($sizes, 'sizes', 'sizes.pack_id', '=', 'pack_tag.pack_id')
            ->join('content_tag', 'content_tag.tag_id', '=', 'pack_tag.tag_id')
            ->join('contents as item', 'item.id', '=', 'content_tag.content_id')
            ->where('item.type', $type->value)->where('item.published', true)
            ->groupBy('pack_tag.pack_id', 'content_tag.content_id', 'sizes.required_tags')
            ->havingRaw('COUNT(*) = sizes.required_tags');
    }
}
