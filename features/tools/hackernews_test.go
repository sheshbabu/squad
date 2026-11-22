package tools

import (
	"slices"
	"testing"
)

func TestRankHackerNewsComments(t *testing.T) {
	comments := []hackerNewsItem{{ID: 1}, {ID: 2}, {ID: 3}, {ID: 4}, {ID: 5}}

	rankHackerNewsComments(comments, []int{3, 1, 4})

	ids := []int{}
	for _, comment := range comments {
		ids = append(ids, comment.ID)
	}
	if !slices.Equal(ids, []int{3, 1, 4, 2, 5}) {
		t.Fatalf("expected ranked comments first and unranked ones last in their old order, got %v", ids)
	}
}
