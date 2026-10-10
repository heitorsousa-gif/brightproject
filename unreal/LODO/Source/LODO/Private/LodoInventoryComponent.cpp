#include "LodoInventoryComponent.h"

ULodoInventoryComponent::ULodoInventoryComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

const TMap<FName, FLodoItemDef>& ULodoInventoryComponent::Items()
{
	static TMap<FName, FLodoItemDef> Table = []
	{
		TMap<FName, FLodoItemDef> T;
		T.Add(TEXT("pano"), FLodoItemDef{ TEXT("Pano"), 3, TEXT("Retalho de rede velha. Curativo ou pavio.") });
		T.Add(TEXT("cachaca"), FLodoItemDef{ TEXT("Cachaça"), 3, TEXT("Álcool de alambique. Desinfeta ou incendeia.") });
		T.Add(TEXT("lamina"), FLodoItemDef{ TEXT("Lâmina"), 3, TEXT("Pedaço de serra, faca quebrada.") });
		T.Add(TEXT("fita"), FLodoItemDef{ TEXT("Fita"), 3, TEXT("Fita isolante.") });
		T.Add(TEXT("polvora"), FLodoItemDef{ TEXT("Pólvora"), 3, TEXT("Restos de fogos de São João.") });
		T.Add(TEXT("municao"), FLodoItemDef{ TEXT("Munição .38"), 24, TEXT("Balas para o revólver.") });
		T.Add(TEXT("garrafa"), FLodoItemDef{ TEXT("Garrafa"), 3, TEXT("Arremesse para distrair.") });
		T.Add(TEXT("molotov"), FLodoItemDef{ TEXT("Molotov"), 3, TEXT("Fogo. Não funciona na água.") });
		T.Add(TEXT("kit"), FLodoItemDef{ TEXT("Kit Médico"), 3, TEXT("Cura ferimentos.") });
		T.Add(TEXT("faca"), FLodoItemDef{ TEXT("Faca Improvisada"), 3, TEXT("Abate silencioso.") });
		T.Add(TEXT("farinha"), FLodoItemDef{ TEXT("Farinha de Mandioca"), 4, TEXT("Mata a fome.") });
		T.Add(TEXT("rapadura"), FLodoItemDef{ TEXT("Rapadura"), 4, TEXT("Doce e duradoura.") });
		T.Add(TEXT("agua"), FLodoItemDef{ TEXT("Água Filtrada"), 4, TEXT("Rara. A água da cheia mata.") });
		T.Add(TEXT("filtro"), FLodoItemDef{ TEXT("Filtro de Máscara"), 4, TEXT("Respira em nuvens de esporos.") });
		return T;
	}();
	return Table;
}

const TArray<FLodoRecipe>& ULodoInventoryComponent::Recipes()
{
	static TArray<FLodoRecipe> List = []
	{
		TArray<FLodoRecipe> R;
		R.Add(FLodoRecipe{ TEXT("kit"), TMap<FName, int32>{ { TEXT("pano"), 1 }, { TEXT("cachaca"), 1 } }, 2.f, TEXT("Cura 50 de vida.") });
		R.Add(FLodoRecipe{ TEXT("molotov"), TMap<FName, int32>{ { TEXT("pano"), 1 }, { TEXT("cachaca"), 1 } }, 2.f, TEXT("Área de fogo.") });
		R.Add(FLodoRecipe{ TEXT("faca"), TMap<FName, int32>{ { TEXT("lamina"), 1 }, { TEXT("fita"), 1 } }, 2.f, TEXT("Abate silencioso de Matracas.") });
		return R;
	}();
	return List;
}

FString ULodoInventoryComponent::ItemName(FName Id)
{
	const FLodoItemDef* Def = Items().Find(Id);
	return Def ? Def->Name : Id.ToString();
}

int32 ULodoInventoryComponent::Count(FName Id) const
{
	const int32* C = Contents.Find(Id);
	return C ? *C : 0;
}

int32 ULodoInventoryComponent::Add(FName Id, int32 Qty)
{
	const FLodoItemDef* Def = Items().Find(Id);
	if (!Def || Qty <= 0)
	{
		return 0;
	}
	const int32 Cur = Count(Id);
	const int32 N = FMath::Min(FMath::Max(0, Def->Max - Cur), Qty);
	if (N > 0)
	{
		Contents.Add(Id, Cur + N);
		OnChanged.Broadcast(Id, N, Cur + N);
	}
	return N;
}

bool ULodoInventoryComponent::Remove(FName Id, int32 Qty)
{
	const int32 Cur = Count(Id);
	if (Cur < Qty)
	{
		return false;
	}
	if (Cur - Qty == 0)
	{
		Contents.Remove(Id);
	}
	else
	{
		Contents.Add(Id, Cur - Qty);
	}
	OnChanged.Broadcast(Id, -Qty, Cur - Qty);
	return true;
}

bool ULodoInventoryComponent::CanCraft(int32 RecipeIndex) const
{
	if (!Recipes().IsValidIndex(RecipeIndex))
	{
		return false;
	}
	const FLodoRecipe& R = Recipes()[RecipeIndex];
	for (const TPair<FName, int32>& C : R.Cost)
	{
		if (Count(C.Key) < C.Value)
		{
			return false;
		}
	}
	const FLodoItemDef* Def = Items().Find(R.Result);
	return Def && Count(R.Result) < Def->Max;
}

bool ULodoInventoryComponent::StartCraft(int32 RecipeIndex)
{
	if (IsCrafting() || !CanCraft(RecipeIndex))
	{
		return false;
	}
	CraftingIndex = RecipeIndex;
	CraftElapsed = 0.f;
	return true;
}

float ULodoInventoryComponent::CraftProgress() const
{
	if (!IsCrafting())
	{
		return 0.f;
	}
	return FMath::Clamp(CraftElapsed / Recipes()[CraftingIndex].Time, 0.f, 1.f);
}

void ULodoInventoryComponent::CancelCraft()
{
	CraftingIndex = INDEX_NONE;
	CraftElapsed = 0.f;
}

void ULodoInventoryComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	if (!IsCrafting())
	{
		return;
	}
	CraftElapsed += DeltaTime;
	const FLodoRecipe& R = Recipes()[CraftingIndex];
	if (CraftElapsed >= R.Time)
	{
		const int32 Index = CraftingIndex;
		CancelCraft();
		if (CanCraft(Index))
		{
			for (const TPair<FName, int32>& C : R.Cost)
			{
				Remove(C.Key, C.Value);
			}
			Add(R.Result, 1);
		}
	}
}
