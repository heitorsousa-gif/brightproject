#include "LodoInteractables.h"

#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "LodoCharacter.h"
#include "LodoInventoryComponent.h"
#include "UObject/ConstructorHelpers.h"

ALodoInteractable::ALodoInteractable()
{
	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	RootComponent = Mesh;
	Mesh->SetCollisionProfileName(TEXT("BlockAllDynamic"));
}

// ---------------------------------------------------------------------------

ALodoPickup::ALodoPickup()
{
	PrimaryActorTick.bCanEverTick = true;
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	if (Cube.Succeeded())
	{
		Mesh->SetStaticMesh(Cube.Object);
	}
	Mesh->SetRelativeScale3D(FVector(0.18f, 0.12f, 0.1f));
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Radius = 140.f;
}

void ALodoPickup::BeginPlay()
{
	Super::BeginPlay();
	BaseScale = Mesh->GetRelativeScale3D();
}

FString ALodoPickup::GetPrompt() const
{
	const FString Name = ULodoInventoryComponent::ItemName(Item);
	return Qty > 1 ? FString::Printf(TEXT("Pegar %s (%d)"), *Name, Qty) : FString::Printf(TEXT("Pegar %s"), *Name);
}

void ALodoPickup::Interact(ALodoCharacter* By)
{
	if (!By)
	{
		return;
	}
	const int32 Got = By->GetInventory()->Add(Item, Qty);
	if (Got <= 0)
	{
		By->PushFeed(FString::Printf(TEXT("%s: mochila cheia"), *ULodoInventoryComponent::ItemName(Item)));
		return;
	}
	By->PushFeed(FString::Printf(TEXT("+%d %s"), Got, *ULodoInventoryComponent::ItemName(Item)));
	Qty -= Got;
	if (Qty <= 0)
	{
		Destroy();
	}
}

void ALodoPickup::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	// brilho sutil: o item "respira" para ser notado (como em TLOU)
	Time += DeltaSeconds;
	const float S = 1.f + 0.08f * FMath::Sin(Time * 4.f);
	Mesh->SetRelativeScale3D(BaseScale * S);
}

// ---------------------------------------------------------------------------

ALodoContainer::ALodoContainer()
{
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	if (Cube.Succeeded())
	{
		Mesh->SetStaticMesh(Cube.Object);
	}
	Mesh->SetRelativeScale3D(FVector(0.9f, 0.6f, 0.7f));
	HoldTime = 1.2f;
}

FString ALodoContainer::GetPrompt() const
{
	return FString::Printf(TEXT("Vasculhar %s"), *Label);
}

void ALodoContainer::Interact(ALodoCharacter* By)
{
	if (!By || !bEnabled)
	{
		return;
	}
	bool bAny = false;
	for (FLodoLoot& L : Loot)
	{
		if (L.Qty <= 0)
		{
			continue;
		}
		const int32 Got = By->GetInventory()->Add(L.Item, L.Qty);
		if (Got > 0)
		{
			By->PushFeed(FString::Printf(TEXT("+%d %s"), Got, *ULodoInventoryComponent::ItemName(L.Item)));
			bAny = true;
		}
		else
		{
			By->PushFeed(FString::Printf(TEXT("%s: mochila cheia"), *ULodoInventoryComponent::ItemName(L.Item)));
		}
		L.Qty -= Got;
	}
	bool bEmpty = true;
	for (const FLodoLoot& L : Loot)
	{
		bEmpty &= L.Qty <= 0;
	}
	if (bEmpty)
	{
		bEnabled = false;
		if (!bAny)
		{
			By->PushFeed(TEXT("Vazio"));
		}
	}
}

// ---------------------------------------------------------------------------

ALodoReadable::ALodoReadable()
{
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Plane(TEXT("/Engine/BasicShapes/Cube.Cube"));
	if (Plane.Succeeded())
	{
		Mesh->SetStaticMesh(Plane.Object);
	}
	Mesh->SetRelativeScale3D(FVector(0.22f, 0.3f, 0.01f));
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Radius = 170.f;
}

void ALodoReadable::Interact(ALodoCharacter* By)
{
	if (By)
	{
		By->OpenReadable(this);
	}
}

// ---------------------------------------------------------------------------

ALodoJumpMarker::ALodoJumpMarker()
{
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Chalk = CreateDefaultSubobject<UTextRenderComponent>(TEXT("Giz"));
	Chalk->SetupAttachment(RootComponent);
	Chalk->SetText(FText::FromString(TEXT("> > >")));
	Chalk->SetHorizontalAlignment(EHTA_Center);
	Chalk->SetVerticalAlignment(EVRTA_TextCenter);
	Chalk->SetWorldSize(40.f);
	Chalk->SetTextRenderColor(FColor(240, 240, 228));
	// deitado no chão, apontando para +X do marcador
	Chalk->SetRelativeLocation(FVector(0.f, 0.f, 1.5f));
	Chalk->SetRelativeRotation(FRotator(90.f, 0.f, 0.f));
}

// ---------------------------------------------------------------------------

ALodoWaterBody::ALodoWaterBody()
{
	Volume = CreateDefaultSubobject<UBoxComponent>(TEXT("Volume"));
	RootComponent = Volume;
	Volume->SetBoxExtent(FVector(5000.f, 5000.f, 300.f));
	Volume->SetCollisionProfileName(TEXT("OverlapAllDynamic"));
	Volume->SetGenerateOverlapEvents(true);
}

double ALodoWaterBody::GetSurfaceZ() const
{
	return Volume->Bounds.Origin.Z + Volume->Bounds.BoxExtent.Z;
}

bool ALodoWaterBody::ContainsXY(const FVector& P) const
{
	const FBox B = Volume->Bounds.GetBox();
	return P.X >= B.Min.X && P.X <= B.Max.X && P.Y >= B.Min.Y && P.Y <= B.Max.Y;
}
